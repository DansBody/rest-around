#!/bin/bash
# usage: run_views.sh name...   (generates design/cast/<name>_views_v1.png)
D="C:/Users/USER/coding project/rest-around/design/cast"
for n in "$@"; do
  ~/.claude/skills/gpt-image-bridge/bin/gpt-image-2 "$(cat "$D/prompts/$n.txt")" "$D/${n}_views_v1.png" --size 1536x1024 \
    --ref "$D/refs/concept_$n.png" --ref "$D/hamster_views_v1.png" > "$D/prompts/$n.log" 2>&1 && echo "$n ok" || echo "$n FAILED"
done
