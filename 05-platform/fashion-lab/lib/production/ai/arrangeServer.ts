import 'server-only';
import Anthropic from '@anthropic-ai/sdk';
import { betaZodOutputFormat } from '@anthropic-ai/sdk/helpers/beta/zod';
import { ArrangementSchema, type Arrangement, type ArrangeRequest } from './arrangeContract';

/**
 * Asks Claude to arrange a garment's flat pattern pieces around the mannequin.
 * Server-only: the API key never reaches the browser.
 */

const SYSTEM = `You are a 3D garment technical designer. Given the flat pattern pieces of a garment and its sewing relationships, you decide where each piece starts around a standing mannequin before a cloth simulation sews the seams shut and drapes the result (like arrangement points in CLO3D or Marvelous Designer). A good arrangement puts every piece over the body region it will cover, facing outward the right way, so seams that are sewn together start close to each other.

Coordinate conventions of the simulator:
- Pattern space: millimetres, x to the right, y downwards; y = 0 is the top of the piece. For bodice pieces drafted this way, the top edge is at the high point of the shoulder.
- anchor "torso": the piece is wrapped around the torso on a cylinder. Its x = 0 line is centred at angleDeg (0 = centre front, 90 = the body's left side, 180 = centre back, -90 = the body's right side). Pattern +x wraps towards increasing angle, i.e. towards the body's left when the piece is at the front. A back panel is drafted as if seen from behind, so set mirror "yes" for back panels: then its +x side also lands on the body's left, matching the front panel it is sewn to at the side seams. offsetMm moves the piece up (+) or down (-) from the default height (top at the base of the neck).
- anchor "arm-left" / "arm-right": the piece is wrapped around that arm (the body's own left / right; the body's left is the +x side). y = 0 of the piece sits at the shoulder joint and y runs down the arm. angleDeg rotates the wrap around the arm (0 puts the piece's x = 0 line on top of the arm). offsetMm slides it along the arm. Use mirror "auto" unless you are certain - the simulator then picks the wrap direction whose seams start closest.
- A sleeve belongs on the arm whose armhole it is sewn to. On the front panel, an armhole edge whose points have x > 0 is on the body's left.
- anchor "skip": leave the piece out of the simulation. The simulator cannot yet fold or layer pieces, so skip collar bands, neckbands, facings, cuffs bands, pockets, interfacing and other small trims, and any piece you cannot place confidently. Never skip the main body panels or sleeves.
- clearanceMm: start gap between body and piece. Torso panels 30-40; sleeves 18-25.

Also pick the mannequin pose that best displays the garment: "relaxed" (arms down, default for most tops), "a-pose" (arms out ~25°, shows wide sleeves or capes), "runway" (slight movement, for dresses and outerwear).

Give every piece in the input exactly one placement.`;

export type ArrangeResult =
  | { ok: true; arrangement: Arrangement; model: string }
  | { ok: false; reason: 'refusal' | 'incomplete' };

export async function arrangeWithClaude(request: ArrangeRequest, client: Anthropic = new Anthropic()): Promise<ArrangeResult> {
  const response = await client.beta.messages.parse({
    model: 'claude-opus-5-5',
    max_tokens: 16000,
    betas: ['server-side-fallback-2026-07-01'],
    fallbacks: 'default',
    system: SYSTEM,
    output_config: { effort: 'medium', format: betaZodOutputFormat(ArrangementSchema) },
    messages: [{ role: 'user', content: `Arrange this pattern on the mannequin.\n\n${JSON.stringify(request)}` }],
  });
  if (response.stop_reason === 'refusal') return { ok: false, reason: 'refusal' };
  if (response.stop_reason === 'max_tokens' || !response.parsed_output) return { ok: false, reason: 'incomplete' };
  return { ok: true, arrangement: response.parsed_output, model: response.model };
}
