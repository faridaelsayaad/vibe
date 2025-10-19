import OpenAI from 'openai';

// Custom OpenCode-style client that can work with any OpenAI-compatible API
export class OpenCodeClient {
  private client: OpenAI;
  
  constructor(config: {
    apiKey: string;
    baseURL: string;
    model: string;
  }) {
    this.client = new OpenAI({
      apiKey: config.apiKey,
      baseURL: config.baseURL,
    });
  }

  async generateCode(prompt: string, projectContext?: string): Promise<{
    code: string;
    files: Record<string, string>;
    summary: string;
  }> {
    const systemPrompt = `You are an expert full-stack developer. Generate complete, production-ready code based on the user's request.

Rules:
- Create multiple files as needed
- Use modern best practices
- Include proper error handling
- Add TypeScript types
- Use Next.js 15, React 18, Tailwind CSS
- Return response in this JSON format:
{
  "summary": "Brief description of what was built",
  "files": {
    "path/to/file.tsx": "file content here",
    "another/file.ts": "another file content"
  }
}

${projectContext ? `Project Context: ${projectContext}` : ''}`;

    const response = await this.client.chat.completions.create({
      model: process.env.OPENCODE_MODEL || 'gpt-4o-mini',
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: prompt }
      ],
      temperature: 0.1,
      max_tokens: 4000
    });

    const content = response.choices[0]?.message?.content || '';
    
    try {
      // Try to parse as JSON first
      const parsed = JSON.parse(content);
      return {
        code: content,
        files: parsed.files || {},
        summary: parsed.summary || 'Code generated successfully'
      };
    } catch {
      // Fallback: treat as raw code
      return {
        code: content,
        files: { 'generated-code.tsx': content },
        summary: 'Generated code (manual parsing needed)'
      };
    }
  }

  async explainCode(code: string): Promise<string> {
    const response = await this.client.chat.completions.create({
      model: process.env.OPENCODE_MODEL || 'gpt-4o-mini',
      messages: [
        { 
          role: 'system', 
          content: 'You are a code reviewer. Explain what this code does in simple terms.' 
        },
        { role: 'user', content: `Explain this code:\n\n${code}` }
      ],
      temperature: 0.1,
      max_tokens: 1000
    });

    return response.choices[0]?.message?.content || 'Could not explain code';
  }

  async improveCode(code: string, improvements: string): Promise<string> {
    const response = await this.client.chat.completions.create({
      model: process.env.OPENCODE_MODEL || 'gpt-4o-mini',
      messages: [
        { 
          role: 'system', 
          content: 'You are a senior developer. Improve the given code based on the requested changes.' 
        },
        { 
          role: 'user', 
          content: `Original code:\n${code}\n\nRequested improvements:\n${improvements}\n\nReturn the improved code:` 
        }
      ],
      temperature: 0.1,
      max_tokens: 4000
    });

    return response.choices[0]?.message?.content || code;
  }
}

