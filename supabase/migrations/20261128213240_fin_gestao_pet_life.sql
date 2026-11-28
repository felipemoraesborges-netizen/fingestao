CREATE TABLE IF NOT EXISTS public.pet_life_estado (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  revisao uuid NOT NULL,
  dados jsonb NOT NULL CHECK (jsonb_typeof(dados) = 'object' AND dados->>'version' = '1'),
  atualizado_em timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.pet_life_historico (
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  pedido uuid NOT NULL,
  acao text NOT NULL CHECK (char_length(acao) BETWEEN 1 AND 40),
  referencia text NOT NULL DEFAULT '' CHECK (char_length(referencia) <= 150),
  custo integer NOT NULL DEFAULT 0 CHECK (custo >= 0),
  credito integer NOT NULL DEFAULT 0 CHECK (credito >= 0),
  xp integer NOT NULL DEFAULT 0 CHECK (xp >= 0),
  detalhes jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(detalhes) = 'object'),
  criado_em timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, pedido),
  CHECK (custo = 0 OR credito = 0)
);

CREATE INDEX IF NOT EXISTS pet_life_historico_recente_idx
  ON public.pet_life_historico (user_id, criado_em DESC, pedido);

ALTER TABLE public.pet_life_estado ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pet_life_historico ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.pet_life_estado, public.pet_life_historico FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE ON public.pet_life_estado TO service_role;
GRANT SELECT, INSERT ON public.pet_life_historico TO service_role;

CREATE OR REPLACE FUNCTION public.fin_pet_ler(p_usuario uuid, p_pedido uuid DEFAULT NULL, p_resumo boolean DEFAULT false)
RETURNS jsonb LANGUAGE sql STABLE SECURITY INVOKER SET search_path = ''
AS $ler$
  WITH titular AS (
    SELECT perfil.jogo_ativo, perfil.moedas, perfil.pet_ativo, salvo.revisao, salvo.dados
    FROM (SELECT p_usuario AS user_id) AS conta
    LEFT JOIN public.progresso_usuario AS perfil USING (user_id)
    LEFT JOIN public.pet_life_estado AS salvo USING (user_id)
  ), pratica AS (
    SELECT CASE WHEN p_resumo THEN '{}'::jsonb
      ELSE public.fin_pratica_estado(p_usuario, (now() AT TIME ZONE 'America/Sao_Paulo')::date) END AS sinais
  )
  SELECT jsonb_build_object(
    'active', coalesce(titular.jogo_ativo, true),
    'balance', coalesce(titular.moedas, 0),
    'level', CASE WHEN p_resumo THEN 1 ELSE fin_gestao_educacao_privado.finplay_nivel(p_usuario) END,
    'revision', titular.revisao, 'state', titular.dados,
    'worlds', CASE WHEN p_resumo THEN 0 ELSE (SELECT count(*) FROM public.eventos_jogo AS evento
      WHERE evento.user_id = p_usuario AND evento.tipo = 'prova') END,
    'lessons', CASE WHEN p_resumo THEN 0 ELSE (SELECT count(*) FROM public.eventos_jogo AS evento
      WHERE evento.user_id = p_usuario AND evento.chave_evento LIKE 'licao:%') END,
    'reserve', NOT p_resumo AND EXISTS (SELECT 1 FROM public.aprendizado_progresso
      WHERE user_id = p_usuario AND licao_id = 'res-funcao' AND concluida_em IS NOT NULL),
    'budget', coalesce((pratica.sinais->>'teto')::boolean, false),
    'goal', coalesce((pratica.sinais->>'meta')::boolean, false),
    'legacy', CASE WHEN p_resumo THEN '[]'::jsonb ELSE coalesce((SELECT jsonb_agg(posse.item_id ORDER BY posse.item_id)
      FROM public.inventario_usuario AS posse JOIN public.catalogo_finplay AS item USING (item_id)
      WHERE posse.user_id = p_usuario AND item.tipo = 'pet'), '[]'::jsonb) END,
    'legacyActive', titular.pet_ativo,
    'skills', CASE WHEN p_resumo THEN '[]'::jsonb ELSE coalesce((SELECT jsonb_agg(licao_id)
      FROM public.aprendizado_progresso WHERE user_id = p_usuario AND concluida_em IS NOT NULL
        AND licao_id IN ('pp-fluxo','ctl-categorias','div-inventario','economia-prova')), '[]'::jsonb) END,
    'journal', CASE WHEN p_resumo THEN '[]'::jsonb ELSE coalesce((SELECT jsonb_agg(to_jsonb(registro) ORDER BY registro.criado_em DESC)
      FROM (SELECT acao, referencia, custo, credito, xp, detalhes, criado_em
        FROM public.pet_life_historico WHERE user_id = p_usuario AND acao NOT IN ('favorite','quality')
        ORDER BY criado_em DESC, pedido LIMIT 100) AS registro), '[]'::jsonb) END,
    'purchases', CASE WHEN p_resumo THEN '[]'::jsonb ELSE coalesce((SELECT jsonb_agg(to_jsonb(registro) ORDER BY registro.criado_em DESC)
      FROM (SELECT acao, referencia, custo, credito, xp, detalhes, criado_em
        FROM public.pet_life_historico WHERE user_id = p_usuario AND acao = 'buy'
        ORDER BY criado_em DESC, pedido LIMIT 100) AS registro), '[]'::jsonb) END,
    'acknowledged', p_pedido IS NOT NULL AND EXISTS (SELECT 1 FROM public.pet_life_historico
      WHERE user_id = p_usuario AND pedido = p_pedido)
  ) FROM titular CROSS JOIN pratica;
$ler$;

CREATE OR REPLACE FUNCTION public.fin_pet_salvar(p_usuario uuid, p_anterior uuid, p_nova uuid, p_pedido uuid,
  p_acao text, p_referencia text, p_custo integer, p_credito integer, p_xp integer, p_xp_jogador integer,
  p_estado jsonb, p_detalhes jsonb)
RETURNS boolean LANGUAGE plpgsql SECURITY INVOKER SET search_path = ''
AS $salvar$
DECLARE
  jogador public.progresso_usuario%ROWTYPE;
  revisao_atual uuid;
BEGIN
  IF p_custo < 0 OR p_credito < 0 OR p_xp < 0 OR p_xp_jogador < 0 OR (p_custo > 0 AND p_credito > 0) THEN
    RAISE EXCEPTION 'Operação virtual inválida.' USING ERRCODE = 'P0001';
  END IF;

  INSERT INTO public.progresso_usuario (user_id) VALUES (p_usuario) ON CONFLICT (user_id) DO NOTHING;
  SELECT * INTO STRICT jogador FROM public.progresso_usuario WHERE user_id = p_usuario FOR UPDATE;
  IF NOT jogador.jogo_ativo THEN RAISE EXCEPTION 'Ative o Modo Jogo.' USING ERRCODE = 'P0001'; END IF;
  IF EXISTS (SELECT 1 FROM public.pet_life_historico WHERE user_id = p_usuario AND pedido = p_pedido) THEN
    RETURN true;
  END IF;
  SELECT revisao INTO revisao_atual FROM public.pet_life_estado WHERE user_id = p_usuario FOR UPDATE;
  IF revisao_atual IS DISTINCT FROM p_anterior THEN RETURN false; END IF;
  IF jogador.moedas < p_custo THEN RAISE EXCEPTION 'Seu saldo de FinCoins é insuficiente.' USING ERRCODE = 'P0001'; END IF;

  INSERT INTO public.pet_life_estado (user_id, revisao, dados) VALUES (p_usuario, p_nova, p_estado)
  ON CONFLICT (user_id) DO UPDATE SET revisao = excluded.revisao, dados = excluded.dados, atualizado_em = now();
  INSERT INTO public.pet_life_historico (user_id, pedido, acao, referencia, custo, credito, xp, detalhes)
    VALUES (p_usuario, p_pedido, p_acao, p_referencia, p_custo, p_credito, p_xp, p_detalhes);

  IF p_custo > 0 OR p_credito > 0 OR p_xp_jogador > 0 THEN
    INSERT INTO public.eventos_jogo (id, user_id, chave_evento, tipo, xp, moedas_ganhas, moedas_gastas, exibido_em)
      VALUES (gen_random_uuid(), p_usuario, 'pet:' || p_pedido::text,
        CASE WHEN p_custo > 0 THEN 'compra' ELSE 'desafio' END,
        p_xp_jogador, p_credito, p_custo, now());
    UPDATE public.progresso_usuario SET moedas = moedas - p_custo + p_credito, xp = xp + p_xp_jogador,
      nivel = least(100, 1 + (xp + p_xp_jogador) / 85)
      WHERE user_id = p_usuario;
  END IF;
  RETURN true;
END;
$salvar$;

CREATE OR REPLACE FUNCTION public.fin_pet_aprendizado_salvar(p_usuario uuid, p_anterior uuid, p_nova uuid,
  p_lote jsonb, p_pet_anterior uuid, p_pet_nova uuid, p_pet_estado jsonb, p_rastro jsonb)
RETURNS boolean LANGUAGE plpgsql SECURITY INVOKER SET search_path = ''
AS $recompensa$
DECLARE
  revisao_atual uuid;
  linha jsonb;
BEGIN
  -- Same lock order as purchases and the original learning RPC.
  PERFORM 1 FROM public.progresso_usuario WHERE user_id = p_usuario FOR UPDATE;
  SELECT revisao INTO revisao_atual FROM public.pet_life_estado WHERE user_id = p_usuario FOR UPDATE;
  IF revisao_atual IS DISTINCT FROM p_pet_anterior THEN RETURN false; END IF;
  IF EXISTS (SELECT 1 FROM jsonb_array_elements(p_rastro) AS rastro(item)
    JOIN public.eventos_jogo AS existente ON existente.user_id = p_usuario AND existente.chave_evento = rastro.item->>'key')
    THEN RETURN false; END IF;
  IF NOT public.fin_aprendizado_salvar(p_usuario, p_anterior, p_nova, p_lote) THEN RETURN false; END IF;

  INSERT INTO public.pet_life_estado (user_id, revisao, dados) VALUES (p_usuario, p_pet_nova, p_pet_estado)
    ON CONFLICT (user_id) DO UPDATE SET revisao = excluded.revisao, dados = excluded.dados, atualizado_em = now();
  FOR linha IN SELECT value FROM jsonb_array_elements(p_rastro) LOOP
    INSERT INTO public.pet_life_historico (user_id, pedido, acao, referencia, credito, xp, detalhes)
      VALUES (p_usuario, (linha->>'id')::uuid, 'aprendizado', linha->>'key', (linha->>'gained')::integer, (linha->>'xp')::integer, linha);
  END LOOP;
  RETURN true;
END;
$recompensa$;

REVOKE ALL ON FUNCTION public.fin_pet_ler(uuid, uuid, boolean),
  public.fin_pet_salvar(uuid, uuid, uuid, uuid, text, text, integer, integer, integer, integer, jsonb, jsonb),
  public.fin_pet_aprendizado_salvar(uuid, uuid, uuid, jsonb, uuid, uuid, jsonb, jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.fin_pet_ler(uuid, uuid, boolean),
  public.fin_pet_salvar(uuid, uuid, uuid, uuid, text, text, integer, integer, integer, integer, jsonb, jsonb),
  public.fin_pet_aprendizado_salvar(uuid, uuid, uuid, jsonb, uuid, uuid, jsonb, jsonb) TO service_role;
