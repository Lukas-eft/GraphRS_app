-- ============================================================================
-- Graph.rs(a) — Trickier Questions, Tighter MC Distractors & Interactive Tasks
-- File: supabase/migration_trickier_questions_and_interactive.sql
-- Idempotent, pg_safeupdate-safe (all UPDATEs include a WHERE clause).
-- ============================================================================

begin;

-- ----------------------------------------------------------------------------
-- Helper 1: Strip hand-holding hints from question prompts (DE / EN / RU)
-- ----------------------------------------------------------------------------
create or replace function pg_temp._strip_prompt_hints(raw_text text)
returns text
language plpgsql
immutable
as $$
declare
  s text := coalesce(raw_text, '');
begin
  if s = '' then
    return s;
  end if;

  -- German giveaways
  s := regexp_replace(s, '\s*\(\s*Punkt[\s-]vor[\s-]Strich[!.]?\s*\)', '', 'gi');
  s := regexp_replace(s, '\s*Beachte\s+(die\s+)?Punkt[\s-]vor[\s-]Strich([-\s]?Regel)?[!.,]?', '', 'gi');
  s := regexp_replace(s, '\s*und\s+beachte\s+Punkt[\s-]vor[\s-]Strich\s*', '', 'gi');
  s := regexp_replace(s, '\s*Denke?\s+an\s+Punkt[\s-]vor[\s-]Strich[!.,]?', '', 'gi');
  s := regexp_replace(s, '\s*Tipp\s*:\s*[^.]*\.?', '', 'gi');
  s := regexp_replace(s, '\s*Hinweis\s*:\s*[^.]*\.?', '', 'gi');
  s := regexp_replace(s, '\s*\(\s*quadratische\s+Terme\s+k[üu]rzen\s+sich\s+heraus[!.]?\s*\)', '', 'gi');
  s := regexp_replace(s, '\s*Achte\s+auf\s+das\s+Minuszeichen\s+vor\s+\$?x\$?[!.]?', '', 'gi');

  -- English giveaways
  s := regexp_replace(s, '\s*\(\s*PEMDAS\s*\)', '', 'gi');
  s := regexp_replace(s, '\s*\(\s*order\s+of\s+operations\s*\)', '', 'gi');
  s := regexp_replace(s, '\s*Remember\s+(PEMDAS|the\s+order\s+of\s+operations)[!.,]?', '', 'gi');
  s := regexp_replace(s, '\s*Note\s*:\s*multiply\s+first[!.,]?', '', 'gi');
  s := regexp_replace(s, '\s*respecting\s+the\s+order\s+of\s+operations', '', 'gi');
  s := regexp_replace(s, '\s*using\s+the\s+correct\s+order\s+of\s+operations', '', 'gi');
  s := regexp_replace(s, '\s*\(\s*notice\s+how\s+the\s+quadratic\s+terms\s+cancel\s+out[!.]?\s*\)', '', 'gi');
  s := regexp_replace(s, '\s*Hint\s*:\s*[^.]*\.?', '', 'gi');

  -- Russian giveaways
  s := regexp_replace(s, '\s*,?\s*с\s+уч[её]том\s+порядка\s+действий', '', 'gi');
  s := regexp_replace(s, '\s*,?\s*соблюдая\s+порядок\s+действий', '', 'gi');
  s := regexp_replace(s, '\s*\(\s*сначала\s+умножение\s*\)', '', 'gi');
  s := regexp_replace(s, '\s*\(\s*квадратичные\s+слагаемые\s+взаимно\s+уничтожаются[!.]?\s*\)', '', 'gi');
  s := regexp_replace(s, '\s*Подсказка\s*:\s*[^.]*\.?', '', 'gi');

  -- Clean up leftover whitespace and double punctuation
  s := regexp_replace(s, '\s{2,}', ' ', 'g');
  s := regexp_replace(s, '\s+([:.,;?!])', '\1', 'g');
  s := regexp_replace(s, ':\s*:', ':', 'g');
  s := btrim(s);

  return s;
end;
$$;

-- ----------------------------------------------------------------------------
-- Helper 2: Tighten obvious/far-apart numeric MC distractors while keeping
--           correctIndex / correctAnswer unchanged and all 4 options distinct
-- ----------------------------------------------------------------------------
create or replace function pg_temp._tighten_mc_question(q jsonb)
returns jsonb
language plpgsql
immutable
as $$
declare
  opts jsonb;
  c_idx int;
  c_text text;
  m_c text[];
  prefix text;
  num_str text;
  suffix text;
  c_val numeric;
  is_int boolean;
  spread_limit numeric;
  cur_opt text;
  m_o text[];
  o_val numeric;
  used_opts text[] := array[]::text[];
  new_opts jsonb := '[]'::jsonb;
  cand_vals numeric[];
  cand_idx int := 1;
  replaced_count int := 0;
  i int;
  k int;
  fmt_cand text;
  v numeric;
begin
  if jsonb_typeof(q->'options') <> 'array' or jsonb_array_length(q->'options') <> 4 then
    return q;
  end if;

  if (q ? 'interactiveConfig') or coalesce(q->>'inputType', '') in ('slope_triangle', 'angle_slider', 'number_line', 'match_pairs') then
    return q;
  end if;

  opts := q->'options';

  -- Resolve correct index from either correctIndex or correctAnswer
  if (q ? 'correctIndex') and (q->>'correctIndex') ~ '^[0-3]$' then
    c_idx := (q->>'correctIndex')::int;
    c_text := opts->>c_idx;
  elsif (q ? 'correctAnswer') then
    c_text := q->>'correctAnswer';
    c_idx := -1;
    for i in 0..3 loop
      if opts->>i = c_text then
        c_idx := i;
        exit;
      end if;
    end loop;
    if c_idx = -1 then
      return q;
    end if;
  else
    return q;
  end if;

  -- Match optional prefix (e.g. "$x = "), numeric value, and optional suffix (e.g. "$")
  m_c := regexp_match(c_text, '^(\$?\s*(?:[a-zA-Z]\s*=\s*)?)(-?\d+(?:\.\d+)?)(\s*\$?)$');
  if m_c is null then
    return q;
  end if;

  prefix := m_c[1];
  num_str := m_c[2];
  suffix := m_c[3];
  c_val := num_str::numeric;
  is_int := (position('.' in num_str) = 0);
  spread_limit := greatest(3, ceil(abs(c_val) * 0.4));

  -- Seed used_opts with the exact correct option first so nothing collides with it
  used_opts := array_append(used_opts, c_text);

  -- Classic student traps: sign flip, off-by-1, off-by-2, close pair
  if is_int then
    if c_val <> 0 then
      cand_vals := array[-c_val, c_val + 1, c_val - 1, c_val + 2, c_val - 2, c_val + 3];
    else
      cand_vals := array[1, -1, 2, -2, 3, -3];
    end if;
  else
    cand_vals := array[-c_val, c_val + 1, c_val - 1, c_val + 0.5, c_val - 0.5, c_val + 2];
  end if;

  -- Keep track of existing options that are NOT replaced
  for i in 0..3 loop
    if i <> c_idx then
      cur_opt := opts->>i;
      m_o := regexp_match(cur_opt, '^(\$?\s*(?:[a-zA-Z]\s*=\s*)?)(-?\d+(?:\.\d+)?)(\s*\$?)$');
      if m_o is not null then
        o_val := m_o[2]::numeric;
        if abs(o_val - c_val) <= spread_limit and not (cur_opt = any(used_opts)) then
          used_opts := array_append(used_opts, cur_opt);
        end if;
      end if;
    end if;
  end loop;

  for i in 0..3 loop
    cur_opt := opts->>i;
    if i = c_idx then
      new_opts := new_opts || to_jsonb(c_text);
    else
      m_o := regexp_match(cur_opt, '^(\$?\s*(?:[a-zA-Z]\s*=\s*)?)(-?\d+(?:\.\d+)?)(\s*\$?)$');
      if m_o is not null and abs(m_o[2]::numeric - c_val) > spread_limit and replaced_count < 2 then
        fmt_cand := cur_opt;
        for k in cand_idx..coalesce(array_length(cand_vals, 1), 0) loop
          v := cand_vals[k];
          if is_int then
            fmt_cand := prefix || trunc(v)::bigint::text || suffix;
          else
            fmt_cand := prefix || v::text || suffix;
          end if;
          if not (fmt_cand = any(used_opts)) then
            cand_idx := k + 1;
            used_opts := array_append(used_opts, fmt_cand);
            replaced_count := replaced_count + 1;
            exit;
          end if;
        end loop;
        new_opts := new_opts || to_jsonb(fmt_cand);
      else
        if not (cur_opt = any(used_opts)) then
          used_opts := array_append(used_opts, cur_opt);
        end if;
        new_opts := new_opts || to_jsonb(cur_opt);
      end if;
    end if;
  end loop;

  if replaced_count > 0 then
    q := jsonb_set(q, '{options}', new_opts, false);
  end if;

  return q;
end;
$$;

-- ----------------------------------------------------------------------------
-- Step 1 & Step 2: Strip hints & tighten MC distractors across ALL lessons
-- ----------------------------------------------------------------------------
do $$
declare
  rec record;
  elem jsonb;
  new_elem jsonb;
  new_qs jsonb;
  changed boolean;
  updated_lessons int := 0;
begin
  for rec in
    select id, questions
    from public.lessons
    where questions is not null
      and jsonb_typeof(questions) = 'array'
      and jsonb_array_length(questions) > 0
  loop
    new_qs := '[]'::jsonb;
    changed := false;

    for elem in select value from jsonb_array_elements(rec.questions) loop
      new_elem := elem;

      if new_elem ? 'prompt' and jsonb_typeof(new_elem->'prompt') = 'string' then
        new_elem := jsonb_set(
          new_elem,
          '{prompt}',
          to_jsonb(pg_temp._strip_prompt_hints(new_elem->>'prompt')),
          false
        );
      end if;

      if new_elem ? 'prompt_en' and jsonb_typeof(new_elem->'prompt_en') = 'string' then
        new_elem := jsonb_set(
          new_elem,
          '{prompt_en}',
          to_jsonb(pg_temp._strip_prompt_hints(new_elem->>'prompt_en')),
          false
        );
      end if;

      if new_elem ? 'prompt_ru' and jsonb_typeof(new_elem->'prompt_ru') = 'string' then
        new_elem := jsonb_set(
          new_elem,
          '{prompt_ru}',
          to_jsonb(pg_temp._strip_prompt_hints(new_elem->>'prompt_ru')),
          false
        );
      end if;

      new_elem := pg_temp._tighten_mc_question(new_elem);

      if new_elem <> elem then
        changed := true;
      end if;

      new_qs := new_qs || jsonb_build_array(new_elem);
    end loop;

    if changed then
      update public.lessons
      set questions = new_qs
      where id = rec.id;
      updated_lessons := updated_lessons + 1;
    end if;
  end loop;

  raise notice 'Updated % lessons (hint stripping + distractor tightening).', updated_lessons;
end $$;

-- ----------------------------------------------------------------------------
-- Step 3: Inject Interactive Geometry & Linear Function Tasks (idempotent)
--         Checks for existing question id prefix 'interactive_' before appending.
-- ----------------------------------------------------------------------------

-- 3a) slope_triangle: Steigung / Lineare Funktionen / Geraden
update public.lessons l
set questions = coalesce(l.questions, '[]'::jsonb) || jsonb_build_array(
  jsonb_build_object(
    'id', 'interactive_slope_triangle_1',
    'inputType', 'slope_triangle',
    'prompt', 'Stelle das Steigungsdreieck so ein, dass es zur linearen Funktion $f(x) = 2x - 1$ passt.',
    'prompt_en', 'Adjust the slope triangle so that it matches the linear function $f(x) = 2x - 1$.',
    'prompt_ru', 'Настрой треугольник наклона так, чтобы он соответствовал линейной функции $f(x) = 2x - 1$.',
    'formula', '$f(x) = 2x - 1$',
    'correctAnswer', 'm = 2',
    'explanation', 'Die Steigung ist $m = \frac{\Delta y}{\Delta x} = \frac{2}{1} = 2$ (oder ein Vielfaches wie $\frac{4}{2}$).',
    'explanation_en', 'The slope is $m = \frac{\Delta y}{\Delta x} = \frac{2}{1} = 2$ (or any equivalent ratio such as $\frac{4}{2}$).',
    'explanation_ru', 'Угловой коэффициент равен $m = \frac{\Delta y}{\Delta x} = \frac{2}{1} = 2$ (или эквивалентное отношение, например $\frac{4}{2}$).',
    'interactiveConfig', jsonb_build_object(
      'slope', 2,
      'intercept', -1,
      'targetDx', 1,
      'targetDy', 2
    )
  )
)
where coalesce(l.title, '') ~* '(steigung|lineare\s+funktion|gerade|linear\s+function)'
  and not exists (
    select 1
    from jsonb_array_elements(coalesce(l.questions, '[]'::jsonb)) as q
    where coalesce(q->>'id', '') like 'interactive_%'
  );

-- 3b) angle_slider: Winkel / Dreieck / Geometrie
update public.lessons l
set questions = coalesce(l.questions, '[]'::jsonb) || jsonb_build_array(
  jsonb_build_object(
    'id', 'interactive_angle_slider_1',
    'inputType', 'angle_slider',
    'prompt', 'Zwei Nebenwinkel ergeben zusammen $180^\circ$. Ein Winkel misst $65^\circ$. Stelle den fehlenden Winkel ein.',
    'prompt_en', 'Two supplementary angles add up to $180^\circ$. One angle measures $65^\circ$. Set the missing angle.',
    'prompt_ru', 'Сумма двух смежных углов равна $180^\circ$. Один угол равен $65^\circ$. Установи величину второго угла.',
    'formula', '$65^\circ + \alpha = 180^\circ$',
    'correctAnswer', '115°',
    'explanation', 'Nebenwinkel ergänzen sich zu $180^\circ$: $\alpha = 180^\circ - 65^\circ = 115^\circ$.',
    'explanation_en', 'Supplementary angles sum to $180^\circ$: $\alpha = 180^\circ - 65^\circ = 115^\circ$.',
    'explanation_ru', 'Сумма смежных углов равна $180^\circ$: $\alpha = 180^\circ - 65^\circ = 115^\circ$.',
    'interactiveConfig', jsonb_build_object(
      'targetAngle', 115,
      'givenAngle', 65,
      'angleMode', 'supplementary'
    )
  )
)
where coalesce(l.title, '') ~* '(winkel|dreieck|geometrie|angle|triangle)'
  and not exists (
    select 1
    from jsonb_array_elements(coalesce(l.questions, '[]'::jsonb)) as q
    where coalesce(q->>'id', '') like 'interactive_%'
  );

-- 3c) number_line: Brüche / Rationale Zahlen / Negative Zahlen / Zahlenstrahl
update public.lessons l
set questions = coalesce(l.questions, '[]'::jsonb) || jsonb_build_array(
  jsonb_build_object(
    'id', 'interactive_number_line_1',
    'inputType', 'number_line',
    'prompt', 'Markiere die Zahl $-1{,}5$ auf dem Zahlenstrahl.',
    'prompt_en', 'Place the number $-1.5$ on the number line.',
    'prompt_ru', 'Отметь число $-1{,}5$ на числовой прямой.',
    'formula', '$-1.5$',
    'correctAnswer', '-1.5',
    'explanation', '$-1{,}5$ liegt genau in der Mitte zwischen $-2$ und $-1$.',
    'explanation_en', '$-1.5$ lies exactly halfway between $-2$ and $-1$.',
    'explanation_ru', '$-1{,}5$ находится ровно посередине между $-2$ и $-1$.',
    'interactiveConfig', jsonb_build_object(
      'min', -5,
      'max', 5,
      'step', 0.5,
      'targetValue', -1.5
    )
  )
)
where coalesce(l.title, '') ~* '(br[üu]ch|rationale\s+zahl|negative\s+zahl|zahlenstrahl|fraction|number\s+line)'
  and not exists (
    select 1
    from jsonb_array_elements(coalesce(l.questions, '[]'::jsonb)) as q
    where coalesce(q->>'id', '') like 'interactive_%'
  );

-- 3d) match_pairs: Terme / Gleichungen / Potenzen / Quadratische
update public.lessons l
set questions = coalesce(l.questions, '[]'::jsonb) || jsonb_build_array(
  jsonb_build_object(
    'id', 'interactive_match_pairs_1',
    'inputType', 'match_pairs',
    'prompt', 'Ordne jeden Term seinem vereinfachten Ausdruck zu.',
    'prompt_en', 'Match each expression with its simplified form.',
    'prompt_ru', 'Сопоставь каждое выражение с его упрощённым видом.',
    'formula', '$(x + a)(x - a) = x^2 - a^2$',
    'correctAnswer', 'all_matched',
    'explanation', 'Nutze die binomischen Formeln, Potenzgesetze und das Distributivgesetz, um die Paare korrekt zuzuordnen.',
    'explanation_en', 'Use binomial formulas, exponent rules, and the distributive law to match each pair correctly.',
    'explanation_ru', 'Используй формулы сокращённого умножения, свойства степеней и распределительный закон.',
    'interactiveConfig', jsonb_build_object(
      'pairs', jsonb_build_array(
        jsonb_build_object('left', '$2(x + 3)$', 'right', '$2x + 6$'),
        jsonb_build_object('left', '$(x + 2)^2$', 'right', '$x^2 + 4x + 4$'),
        jsonb_build_object('left', '$(x - 3)(x + 3)$', 'right', '$x^2 - 9$'),
        jsonb_build_object('left', '$x^2 \cdot x^3$', 'right', '$x^5$')
      )
    )
  )
)
where coalesce(l.title, '') ~* '(term|gleichung|potenz|quadratisch|equation|power|quadratic)'
  and not exists (
    select 1
    from jsonb_array_elements(coalesce(l.questions, '[]'::jsonb)) as q
    where coalesce(q->>'id', '') like 'interactive_%'
  );

commit;
