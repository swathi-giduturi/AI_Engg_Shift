# MCP learning landscape (free material)

Researched 2026-11-26. Only pages opened this run are listed as sections. Page text is summarised, not copied.
Note: the official docs now show spec version 2026-07-28 (Dynamic Client Registration deprecated, protocol is stateless, no sessions). Older tutorials may describe 2025 behaviour.

## 1. Official MCP documentation and tutorials
- Provider: Model Context Protocol project (modelcontextprotocol.io)
- URL: https://modelcontextprotocol.io/llms.txt (index); pages under https://modelcontextprotocol.io/docs/2026-07-28/
- Free? Yes, no sign-up
- Format: reading, text tutorials with code tabs
- Length: not stated
- Pages in order (from index):
  - Learn: What is MCP; Architecture overview; Understanding servers; Understanding clients; Versioning
  - Develop: Connect to local servers; Connect to remote servers; Build with Agent Skills; Build an MCP server; Build an MCP client; Client best practices; SDKs
  - Security tutorials: Understanding Authorization in MCP; Security Best Practices; Local Server Security
- Opened in detail:
  - "Build an MCP server": weather server with two tools, tabs for several languages (Python confirmed; other tabs not checked), connects to Claude Desktop; explains resources/tools/prompts, focuses on tools; covers logging.
  - "Understanding Authorization": OAuth 2.1 flow step by step, client registration (pre-registration, Client ID Metadata Documents), choosing an auth server, working examples in TypeScript, Python, C#, opaque tokens, deploying beyond localhost, testing with MCP Inspector, common pitfalls.
  - "Security Best Practices": confused deputy, token passthrough, SSRF, state handle hijacking, local server compromise, OAuth URL validation, stdio proxy risks, mix-up attacks, localhost redirect impersonation, CIMD trust, scope minimisation.
- Depth: intro (learn, build server/client) to advanced (auth, security)
- Labs/projects/certificate: no certificate; code-along tutorials; no graded labs
- Last updated: not shown (versioned docs 2026-07-28)
- Language: Python, TypeScript, C# shown in auth page; English

## 2. MCP quickstart-resources (GitHub)
- Provider: modelcontextprotocol GitHub org
- URL: https://github.com/modelcontextprotocol/quickstart-resources
- Free? Yes, no sign-up
- Format: code repository accompanying the official server/client tutorials
- Length: not stated
- Contents: weather servers and chatbot clients in Python, TypeScript, Go, Rust, Ruby; CI smoke tests via make check
- Depth: intro; runnable reference code. Chat clients need an Anthropic API key to chat (they list tools without one)
- Labs/projects/certificate: reference code only; no certificate
- Last updated: not shown
- Language: Python, TypeScript, Go, Rust, Ruby

## 3. MCP for Beginners
- Provider: Microsoft (GitHub, MIT licence)
- URL: https://github.com/microsoft/mcp-for-beginners
- Free? Yes, no sign-up
- Format: text curriculum plus code samples, workshop, lab path
- Length: not stated (13 modules, roughly 50 lessons and guides)
- Modules in order: 00 Introduction; 01 Core concepts (incl. what changed in 2026-07-28); 02 Security (incl. CIMD and DCR authorization); 03 Getting started (first server/client, LLM client, VS Code, stdio and HTTP streaming, Foundry Toolkit, testing, deployment, simple auth, hosts, Inspector, sampling, MCP Apps); 04 Practical implementation (incl. pagination); 05 Advanced topics (Azure, multi-modality, OAuth2, roots, routing, sampling, scaling, security, web search, realtime, Entra ID, context engineering, custom transport, protocol features); 06 Community contributions; 07 Early adoption insights; 08 Best practices; 09 Case studies; 10 Hands-on workshop (server with Foundry Toolkit); 11 Database integration (PostgreSQL, 13 labs); 12 MCP tooling
- Depth: intro to advanced; labs and workshop yes; no certificate mentioned
- Last updated: not stated on page
- Language: code in C#, Java, JavaScript, Rust, Python, TypeScript; docs translated into 50+ languages

## 4. Hugging Face MCP Course
- Provider: Hugging Face, in partnership with Anthropic
- URL: https://huggingface.co/learn/mcp-course/unit0/introduction
- Free? Yes; free Hugging Face account needed
- Format: text chapters and projects, community Discord optional
- Length: about 3-4 hours per week, one chapter per week (about 5 weeks implied; total not stated)
- Chapters in order: 0 Onboarding; 1 MCP fundamentals, architecture, core concepts; 2 End-to-end use case; 3 Deployed use case; 4 Bonus units (individual unit names not listed on the page)
- Depth: intro to intermediate; prerequisites: basic LLM/API concepts and one language
- Labs/projects: yes (use case units); certificates: free fundamentals certificate (unit 1) and completion certificate (units 2 and 3), or audit without one
- Last updated: not shown
- Language: Python and TypeScript examples; course language not stated

## 5. MCP: Build Rich-Context AI Apps with Anthropic
- Provider: DeepLearning.AI; instructor Elie Schoppik (Anthropic)
- URL: https://www.deeplearning.ai/short-courses/mcp-build-rich-context-ai-apps-with-anthropic/
- Free? Free to enrol during platform beta ("limited time"); PRO membership only for an accomplishment certificate
- Format: short video course with code examples and graded quiz
- Length: page says 1h58m; search snippets show 1h48m and 1h38m (inconsistent)
- Lessons in order: Introduction; Why MCP; MCP architecture; Chatbot example; Creating an MCP server; Creating an MCP client; Connecting chatbot to reference servers; Adding prompt and resource features; Configuring servers for Claude Desktop; Creating and deploying remote servers; Conclusion; Appendix tips; Quiz
- Depth: intermediate; labs: code-example lessons; projects: chatbot; certificate: PRO only
- Last updated: not shown
- Language: Python per search snippet (not on opened page); English

## 6. Build AI Apps with MCP Server: Working with Box Files
- Provider: DeepLearning.AI; instructor Ben Kus (Box CTO)
- URL: https://www.deeplearning.ai/short-courses/build-ai-apps-with-mcp-server-working-with-box-files
- Free? Free to enrol during beta ("limited time"); PRO for certificate
- Format: short video course with code and quiz
- Length: 36 minutes (lessons sum to 33)
- Lessons in order: Introduction; Simple invoice processing app; Introduction to Box MCP server; Processing invoices with Box MCP server; Single-agent to multi-agent architecture; Processing invoices with multi-agent system; Conclusion; Quiz
- Depth: intermediate; uses an existing vendor MCP server (consuming, not building); project: invoice app
- Last updated: not shown
- Language: not stated

## 7. Learn MCP Essentials and Create Secure Agent Interfaces with FastMCP
- Provider: freeCodeCamp (course by Carlos Leon, article by Beau Carnes)
- URL: https://www.freecodecamp.org/news/learn-mcp-essentials-and-how-to-create-secure-agent-interfaces-with-fastmcp/
- Free? Yes, no sign-up
- Format: YouTube video course (embedded in article)
- Length: about 1 hour
- Sections in order: About MCP; Coding scenarios 1-3; Testing MCPs with GitHub Copilot; Bonus: deploying on FastMCP Cloud
- Depth: intro; hands-on coding scenarios; no certificate stated
- Last updated: article dated 2025-10-15 (predates 2026-07-28 spec)
- Language: Python (FastMCP library, per search snippet); English

## Could not verify
- Anthropic Academy "Introduction to Model Context Protocol" (anthropic.skilljar.com) and "Model Context Protocol: Advanced Topics": Skilljar returned 403. Search snippets say free, Python SDK, about 10 lessons, but unverified.
- Coursera Anthropic-offered "Introduction to Model Context Protocol": not opened; pricing unknown.
- Stanford AI Catalyst listing: host did not resolve.
- Scrimba, Udemy, DataCamp MCP courses: paid or unclear; not opened (Scrimba comparison article opened but is a secondary source).
- Hugging Face per-unit lesson names and any Hugging Face MCP Course language support.
- Any university course series: none found or opened.
- Other YouTube series: only the freeCodeCamp one was opened.
