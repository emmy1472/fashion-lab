import { NextRequest, NextResponse } from 'next/server';
import Anthropic from '@anthropic-ai/sdk';
import { createClient } from '@/lib/supabase/server';
import { ArrangeRequestSchema } from '@/lib/production/ai/arrangeContract';
import { arrangeWithClaude } from '@/lib/production/ai/arrangeServer';

/**
 * POST /api/ai/arrange
 * Reads a garment's flat pattern (outlines, edges, seams) and asks Claude where each piece
 * should start around the mannequin before the cloth simulation sews it together.
 */



function isSupabaseConfigured() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  return !!url && !url.includes('placeholder');
}

export async function POST(request: NextRequest) {
  // Every call costs money: only signed-in users (or local development without Supabase).
  if (isSupabaseConfigured()) {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ error: 'Sign in to use AI arrangement.' }, { status: 401 });
  } else if (process.env.NODE_ENV === 'production') {
    return NextResponse.json({ error: 'AI arrangement is unavailable.' }, { status: 503 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body.' }, { status: 400 });
  }
  const parsed = ArrangeRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid pattern description.', issues: parsed.error.issues.slice(0, 5) }, { status: 400 });
  }

  try {
    const result = await arrangeWithClaude(parsed.data);
    if (!result.ok) {
      return result.reason === 'refusal'
        ? NextResponse.json({ error: 'The AI declined this request.' }, { status: 422 })
        : NextResponse.json({ error: 'The AI answer was incomplete. Try again.' }, { status: 502 });
    }
    return NextResponse.json({ arrangement: result.arrangement, model: result.model });
  } catch (err) {
    if (err instanceof Anthropic.BadRequestError) {
      // e.g. no API credit on the account: Anthropic's own explanation is the useful part
      const detail = (err.error as { error?: { message?: string } } | undefined)?.error?.message;
      return NextResponse.json({ error: detail ? `AI request rejected: ${detail}` : 'AI request rejected (400).' }, { status: 502 });
    }
    if (err instanceof Anthropic.AuthenticationError) {
      return NextResponse.json({ error: 'The Anthropic API key was rejected.' }, { status: 503 });
    }
    if (err instanceof Anthropic.RateLimitError) {
      return NextResponse.json({ error: 'AI is busy right now. Try again in a minute.' }, { status: 429 });
    }
    if (err instanceof Anthropic.APIConnectionError) {
      return NextResponse.json({ error: 'Could not reach the AI service.' }, { status: 502 });
    }
    if (err instanceof Anthropic.APIError) {
      return NextResponse.json({ error: `AI request failed (${err.status}).` }, { status: 502 });
    }
    if (err instanceof Anthropic.AnthropicError) {
      // no credentials found (env var, auth token or `ant auth login` profile)
      return NextResponse.json(
        { error: 'AI arrangement is not configured: set ANTHROPIC_API_KEY in .env.local and restart the dev server.' },
        { status: 503 }
      );
    }
    throw err;
  }
}
