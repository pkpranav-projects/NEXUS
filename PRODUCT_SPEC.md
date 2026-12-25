# Nexus Product Specification

## Mission
Nexus is a universal personal discovery, research, and knowledge platform uniting three connected experiences in a single modular architecture:

1. **Discover** — Automatically aggregate open internet sources (GitHub, Hacker News, arXiv, Hugging Face, RSS/Atom, custom declarative connectors) into personalized Spaces ranked by user-controlled sliders.
2. **Save & Organize** — Capture any linkable webpage, Reddit/X/LinkedIn link, paper, or selected quote via the web UI, `POST /api/v1/items`, Firefox/Chrome/Edge extensions, or Android Share Sheet into Collections with tags and notes.
3. **Understand** — Optionally connect any cloud or local LLM (OpenAI, Anthropic, Gemini, DeepSeek, OpenRouter, Groq, Ollama, LM Studio) for item summaries and cited Q&A across your feed and library — while keeping core functionality 100% deterministic when AI is disabled.

## Intent-Based Onboarding & Spaces
New accounts pick a starting preset (`researcher`, `developer`, `builder`, `student`, `entrepreneur`, `news_reader`, `pkm`, `custom`). Each preset configures starter open sources, interest keywords, and ranking weights while allowing unlimited custom Spaces later.
