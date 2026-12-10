#!/usr/bin/env bash
# SPDX-FileCopyrightText: Copyright (c) 2026, NVIDIA CORPORATION & AFFILIATES.
# All rights reserved.
# SPDX-License-Identifier: Apache-2.0
#
# One-shot health probe for the running Auto Ontology stack.
#
# Probes (with bounded retries, never a long-lived foreground process):
#   backend    http://localhost:3001/api/health/live
#   ingestion  http://localhost:3002/health/live
#   frontend   http://localhost:3000/  (any status < 500)
#
# Override with: BACKEND_URL / INGESTION_URL / FRONTEND_URL
#                HEALTH_RETRIES (default 30), HEALTH_INTERVAL (default 5s)

set -euo pipefail

BACKEND_URL="${BACKEND_URL:-http://localhost:3001/api/health/live}"
INGESTION_URL="${INGESTION_URL:-http://localhost:3002/health/live}"
FRONTEND_URL="${FRONTEND_URL:-http://localhost:3000/}"
HEALTH_RETRIES="${HEALTH_RETRIES:-30}"
HEALTH_INTERVAL="${HEALTH_INTERVAL:-5}"

if ! command -v curl >/dev/null 2>&1; then
  echo "[health] ERROR: curl is required for the health probe." >&2
  exit 1
fi

probe_exact() {
  name="$1"
  url="$2"
  i=1
  while [ "$i" -le "$HEALTH_RETRIES" ]; do
    code="$(curl -s -o /dev/null -w '%{http_code}' --max-time 5 "$url" 2>/dev/null || true)"
    if [ "$code" = "200" ]; then
      echo "[health] OK   ${name} -> ${url} (200)"
      return 0
    fi
    if [ "$i" -lt "$HEALTH_RETRIES" ]; then
      sleep "$HEALTH_INTERVAL"
    fi
    i=$((i + 1))
  done
  echo "[health] FAIL ${name} -> ${url} (last status: ${code:-no-response})" >&2
  return 1
}

probe_frontend() {
  url="$1"
  i=1
  while [ "$i" -le "$HEALTH_RETRIES" ]; do
    code="$(curl -s -o /dev/null -w '%{http_code}' --max-time 5 "$url" 2>/dev/null || true)"
    if [ -n "$code" ] && [ "$code" != "000" ] && [ "$code" -lt 500 ]; then
      echo "[health] OK   frontend -> ${url} (${code})"
      return 0
    fi
    if [ "$i" -lt "$HEALTH_RETRIES" ]; then
      sleep "$HEALTH_INTERVAL"
    fi
    i=$((i + 1))
  done
  echo "[health] FAIL frontend -> ${url} (last status: ${code:-no-response})" >&2
  return 1
}

echo "[health] probing backend, ingestion service and frontend (retries=${HEALTH_RETRIES}, interval=${HEALTH_INTERVAL}s)"

status=0
probe_exact "backend" "$BACKEND_URL" || status=1
probe_exact "ingestion" "$INGESTION_URL" || status=1
probe_frontend "$FRONTEND_URL" || status=1

if [ "$status" -eq 0 ]; then
  echo "[health] all checks passed."
else
  echo "[health] one or more checks failed; see 'make logs' and the README troubleshooting section." >&2
fi

exit "$status"