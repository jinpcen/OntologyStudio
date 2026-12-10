#!/usr/bin/env bash
# SPDX-FileCopyrightText: Copyright (c) 2026, NVIDIA CORPORATION & AFFILIATES.
# All rights reserved.
# SPDX-License-Identifier: Apache-2.0
#
# Prepare a local .env for the Auto Ontology stack.
#
# - Creates .env from .env.example when it does not exist yet.
# - Replaces the weak sample AUTH_SECRET with a random value.
# - Warns (without failing) about placeholder credentials that are only needed
#   for full functionality; liveness/readiness does not need a model key.
#
# This script is idempotent: an existing .env is never overwritten.

set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT_DIR"

ENV_FILE=".env"
EXAMPLE_FILE=".env.example"

if [ ! -f "$EXAMPLE_FILE" ]; then
  echo "[env] ERROR: $EXAMPLE_FILE not found in $ROOT_DIR" >&2
  exit 1
fi

if [ -f "$ENV_FILE" ]; then
  echo "[env] $ENV_FILE already exists; leaving it unchanged."
else
  cp "$EXAMPLE_FILE" "$ENV_FILE"
  chmod 600 "$ENV_FILE"
  echo "[env] created $ENV_FILE from $EXAMPLE_FILE"
fi

# Replace the shipped sample AUTH_SECRET with a random one.
if grep -q '^AUTH_SECRET=myverylongsecret123$' "$ENV_FILE"; then
  if command -v openssl >/dev/null 2>&1; then
    secret="$(openssl rand -base64 32 | tr -d '\n')"
  else
    secret="$(head -c 48 /dev/urandom | base64 | tr -d '\n')"
  fi
  sed -i "s|^AUTH_SECRET=.*|AUTH_SECRET=${secret}|" "$ENV_FILE"
  echo "[env] generated a random AUTH_SECRET in $ENV_FILE"
fi

warn_placeholder() {
  key="$1"
  placeholder="$2"
  hint="$3"
  if grep -q "^${key}=${placeholder}$" "$ENV_FILE" 2>/dev/null; then
    echo "[env] NOTE: ${key} is still the sample placeholder (${placeholder})." >&2
    echo "[env]       ${hint}" >&2
  fi
}

warn_placeholder "DEFAULT_MODELS_API_KEY" "nvapi-your-api-key-here" \
  "The stack starts for health checks, but model-backed features (ingestion, semantic compilation, chat) need a real NVIDIA API key from https://build.nvidia.com."
warn_placeholder "POSTGRES_PASSWORD" "change-me" \
  "Replace this before any non-local use; it is the database password shared by the stack."
warn_placeholder "PGADMIN_PASSWORD" "change-me" \
  "Replace this before any non-local use; it is the pgAdmin login password."

echo "[env] ready: $ROOT_DIR/$ENV_FILE"