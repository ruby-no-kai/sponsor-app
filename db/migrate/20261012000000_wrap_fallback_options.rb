# frozen_string_literal: true

# Rewrites form_descriptions.fallback_options into the shape of the
# rubykaigi.sponsor_app.internal.FallbackOptions message, {"options": [...]}.
class WrapFallbackOptions < ActiveRecord::Migration[8.1]
  def up
    # A legacy {value => name} Hash, or the {} default. Runs first, as the wrapped arrays below are objects too.
    execute <<~SQL.squish
      UPDATE form_descriptions
      SET fallback_options = jsonb_build_object('options', COALESCE(
        (
          SELECT jsonb_agg(jsonb_build_object('value', entry.key, 'name', entry.value #>> '{}') ORDER BY entry.position)
          FROM jsonb_each(fallback_options) WITH ORDINALITY AS entry(key, value, position)
        ),
        '[]'::jsonb
      ))
      WHERE jsonb_typeof(fallback_options) = 'object'
    SQL

    # An array of options, rebuilt so it decodes: the message's parser refuses a number or null where
    # it holds a string. Keys stay snake_case, the .proto field names FormDescription writes in.
    execute <<~SQL.squish
      UPDATE form_descriptions
      SET fallback_options = jsonb_build_object('options', COALESCE(
        (
          SELECT jsonb_agg(jsonb_strip_nulls(jsonb_build_object(
            'value', option.value ->> 'value',
            'name', option.value ->> 'name',
            'conditions', (
              SELECT jsonb_agg(jsonb_strip_nulls(jsonb_build_object(
                'plans', (
                  SELECT jsonb_agg(plan.value #>> '{}' ORDER BY plan.position)
                  FROM jsonb_array_elements(
                    CASE jsonb_typeof(condition.value -> 'plans') WHEN 'array' THEN condition.value -> 'plans' END
                  ) WITH ORDINALITY AS plan(value, position)
                  WHERE jsonb_typeof(plan.value) <> 'null'
                ),
                'booth_request', (
                  SELECT request FROM (
                    SELECT COALESCE(condition.value -> 'booth_request', condition.value -> 'boothRequest') AS request
                  ) AS booth WHERE jsonb_typeof(request) = 'boolean'
                )
              )) ORDER BY condition.position)
              FROM jsonb_array_elements(
                CASE jsonb_typeof(option.value -> 'conditions') WHEN 'array' THEN option.value -> 'conditions' END
              ) WITH ORDINALITY AS condition(value, position)
              WHERE jsonb_typeof(condition.value) = 'object'
            ),
            'priority_human', (
              SELECT jsonb_agg(item.value #>> '{}' ORDER BY item.position)
              FROM jsonb_array_elements(
                CASE jsonb_typeof(COALESCE(option.value -> 'priority_human', option.value -> 'priorityHuman'))
                  WHEN 'array' THEN COALESCE(option.value -> 'priority_human', option.value -> 'priorityHuman')
                END
              ) WITH ORDINALITY AS item(value, position)
              WHERE jsonb_typeof(item.value) <> 'null'
            )
          )) ORDER BY option.position)
          FROM jsonb_array_elements(fallback_options) WITH ORDINALITY AS option(value, position)
          WHERE jsonb_typeof(option.value) = 'object'
        ),
        '[]'::jsonb
      ))
      WHERE jsonb_typeof(fallback_options) = 'array'
    SQL

    change_column_default :form_descriptions, :fallback_options, from: {}, to: {options: []}
  end

  # Back to the array the Hash-based reader took, with its snake_case keys and no empty members.
  def down
    change_column_default :form_descriptions, :fallback_options, from: {options: []}, to: {}

    execute <<~SQL.squish
      UPDATE form_descriptions
      SET fallback_options = COALESCE(
        (
          SELECT jsonb_agg(jsonb_strip_nulls(jsonb_build_object(
            'value', option.value -> 'value',
            'name', option.value -> 'name',
            'conditions', (
              SELECT jsonb_agg(jsonb_strip_nulls(jsonb_build_object(
                'plans', NULLIF(condition.value -> 'plans', '[]'::jsonb),
                'booth_request', COALESCE(condition.value -> 'booth_request', condition.value -> 'boothRequest')
              )) ORDER BY condition.position)
              FROM jsonb_array_elements(
                CASE jsonb_typeof(option.value -> 'conditions') WHEN 'array' THEN option.value -> 'conditions' END
              ) WITH ORDINALITY AS condition(value, position)
            ),
            'priority_human', NULLIF(
              COALESCE(option.value -> 'priority_human', option.value -> 'priorityHuman'),
              '[]'::jsonb
            )
          )) ORDER BY option.position)
          FROM jsonb_array_elements(fallback_options -> 'options') WITH ORDINALITY AS option(value, position)
        ),
        '[]'::jsonb
      )
    SQL
  end
end
