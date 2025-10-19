import { NextRequest } from 'next/server';
import { OpenCodeClient } from '@/lib/opencode-client';

export async function POST(request: NextRequest) {
  try {
    const { prompt } = await request.json();

    if (!prompt) {
      return Response.json({ error: 'Prompt is required' }, { status: 400 });
    }

    // Initialize OpenCode client with your configuration
    const opencode = new OpenCodeClient({
      apiKey: process.env.OPENCODE_API_KEY || '',
      baseURL: process.env.OPENCODE_BASE_URL || 'https://api.openai.com/v1',
      model: process.env.OPENCODE_MODEL || 'gpt-4o-mini'
    });

    console.log('🚀 Generating code with OpenCode client...');
    const result = await opencode.generateCode(prompt);

    return Response.json({
      success: true,
      result: result
    });

  } catch (error) {
    console.error('❌ OpenCode test error:', error);
    return Response.json({ 
      error: 'Failed to generate code',
      details: error instanceof Error ? error.message : 'Unknown error'
    }, { status: 500 });
  }
}

export async function GET() {
  return Response.json({ 
    message: 'OpenCode Test API',
    usage: 'POST with { "prompt": "your request" }',
    config: {
      hasApiKey: !!process.env.OPENCODE_API_KEY,
      baseURL: process.env.OPENCODE_BASE_URL,
      model: process.env.OPENCODE_MODEL
    }
  });
}

