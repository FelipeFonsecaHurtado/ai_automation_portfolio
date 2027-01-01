#!/usr/bin/env bash
# Regenera las capturas de terminal de los README ejecutando los comandos de verdad.
# Uso (desde la raíz del repo, después de `npm install` en cada proyecto):  bash tools/make-screenshots.sh
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"

shot() { # <proyecto> <nombre> <comando npm> <texto mostrado>
  local dir="$ROOT/projects/$1"
  mkdir -p "$dir/docs/img"
  (cd "$dir" && { eval "$3" 2>&1 || true; }) | python3 "$ROOT/tools/terminal_svg.py" "$dir/docs/img/$2.svg" "$4"
}

shot 01-voice-callback-scheduler demo "npm run -s demo" "npm run demo"
shot 03-medical-appointments-voice-agent demo "npm run -s demo" "npm run demo"
shot 03-medical-appointments-voice-agent demo-changes "npm run -s demo:changes" "npm run demo:changes"
shot 04-automation-audit-guide audit "npm run -s audit" "npm run audit"
shot 04-automation-audit-guide reconcile "npm run -s reconcile" "npm run reconcile"
shot 05-interview-scheduling-voice-agent plan "npm run -s plan" "npm run plan"
shot 06-voice-agent-prompt-guide check "npm run -s check" "npm run check"
shot 06-voice-agent-prompt-guide check-good "npm run -s check:good" "npm run check:good"
MAX_LINES=44 shot 07-voice-agent-call-metrics report "npm run -s report" "npm run report"
MAX_LINES=44 shot 08-pbx-config-diff-recovery demo "npm run -s demo" "npm run demo"
shot 09-voice-agent-scenario-tests scenarios "npm run -s scenarios" "npm run scenarios"
MAX_LINES=44 shot 10-voice-agent-cost-calculator calc "npm run -s calc" "npm run calc"
MAX_LINES=44 shot 10-voice-agent-cost-calculator calc-llamadas "npm run -s calc:llamadas" "npm run calc:llamadas"
MAX_LINES=44 shot 11-erlang-staffing-calculator plan "npm run -s plan" "npm run plan"
MAX_LINES=44 shot 12-voice-agent-prompt-templates check "npm run -s check:ejemplo" "npm run check:ejemplo"
MAX_LINES=44 shot 12-voice-agent-prompt-templates scenarios "npm run -s scenarios" "npm run scenarios"
(cd "$ROOT/projects/13-automated-report-skill" && npm run -s seed -- --force >/dev/null)
MAX_LINES=44 shot 13-automated-report-skill report "npm run -s report" "npm run report"
MAX_LINES=44 shot 13-automated-report-skill verify "npm run -s verify:malo" "npm run verify:malo"
MAX_LINES=44 shot 14-n8n-ai-support-desk cases "npm run -s cases" "npm run cases"
MAX_LINES=44 shot 14-n8n-ai-support-desk check "npm run -s check" "npm run check"
echo "Capturas generadas."
