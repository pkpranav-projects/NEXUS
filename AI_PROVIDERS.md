# Universal AI Providers (`@nexus/ai-gateway`)

AI is **completely optional**. Every core workflow runs deterministically with zero AI keys configured.

Supported providers (OpenAI-compatible + native Anthropic adapter):
- **OpenAI** (`https://api.openai.com/v1`)
- **Anthropic Claude** (`https://api.anthropic.com/v1`)
- **Google Gemini** (`https://generativelanguage.googleapis.com/v1beta/openai`)
- **DeepSeek** (`https://api.deepseek.com/v1`)
- **OpenRouter** (`https://openrouter.ai/api/v1`)
- **Groq** (`https://api.groq.com/openai/v1`)
- **Ollama (Local)** (`http://127.0.0.1:11434/v1`)
- **LM Studio (Local)** (`http://127.0.0.1:1234/v1`)
- **Custom OpenAI-Compatible**

## Privacy & Safety
- API keys are encrypted at rest in `user_secrets` (AES-256-GCM) and never returned to the browser.
- Retrieved content is wrapped in `<untrusted_content>` tags with closing-tag stripping before model calls.
- Cloud backends cannot reach your laptop's `localhost`; use local Windows execution or an explicit authenticated tunnel for Ollama/LM Studio.
- Sending feed snippets for Q&A synthesis requires explicit user consent in **Settings → AI Provider Gateway**.
