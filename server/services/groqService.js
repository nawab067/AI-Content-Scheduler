const axios = require('axios');

const GROQ_API_URL = 'https://api.groq.com/openai/v1/chat/completions';
const DEFAULT_MODEL = 'openai/gpt-oss-120b';

// Helper: turn the AI text response into a clean JavaScript object
function parseJsonResponse(rawText) {
  if (!rawText || typeof rawText !== 'string') {
    throw new Error('AI returned an empty response.');
  }

  // Remove <think> tags or markdown ```json fences if the model included them
  const cleaned = rawText
    .replace(/<think>[\s\S]*?<\/think>/gi, '')
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();

  try {
    return JSON.parse(cleaned);
  } catch {
    throw new Error('AI response was not valid JSON.');
  }
}

// Helper: clean up hashtags into an array like ["#AI", "#Tech"]
function cleanHashtags(rawHashtags) {
  const list = Array.isArray(rawHashtags)
    ? rawHashtags
    : typeof rawHashtags === 'string'
      ? rawHashtags.split(/[\s,]+/)
      : [];

  const result = [];
  for (const item of list) {
    const clean = String(item).trim().replace(/[^a-zA-Z0-9_#]/g, '');
    if (!clean) continue;
    const withHash = clean.startsWith('#') ? clean : `#${clean}`;
    if (!result.includes(withHash)) {
      result.push(withHash);
    }
    if (result.length >= 10) break;
  }
  return result;
}

// Call Groq API to generate social media content in structured JSON format
async function generateSocialContent({ topic, tone, platforms }) {
  const apiKey = process.env.GROQ_API_KEY;
  const model = process.env.GROQ_MODEL || DEFAULT_MODEL;

  if (!apiKey || !apiKey.trim()) {
    const error = new Error('GROQ_API_KEY is missing in server/.env.');
    error.statusCode = 500;
    throw error;
  }

  const systemPrompt = `You are a social media content writer and SEO expert.
Return ONLY a valid JSON object with these exact keys:
{
  "hook": "short attention-grabbing opening line",
  "instagramCaption": "engaging Instagram caption with call-to-action (or empty string if Instagram is not selected)",
  "linkedinText": "professional LinkedIn post (or empty string if LinkedIn is not selected)",
  "xText": "short X/Twitter post under 280 characters (or empty string if X is not selected)",
  "hashtags": ["#tag1", "#tag2", "#tag3", "#tag4", "#tag5"],
  "seoSummary": "1 to 2 sentence SEO summary"
}`;

  const userPrompt = `Topic: ${topic}
Tone: ${tone}
Selected Platforms: ${platforms.join(', ')}`;

  try {
    const response = await axios.post(
      GROQ_API_URL,
      {
        model,
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPrompt },
        ],
        temperature: 0.7,
        max_completion_tokens: 2048,
        response_format: { type: 'json_object' },
      },
      {
        headers: {
          Authorization: `Bearer ${apiKey.trim()}`,
          'Content-Type': 'application/json',
        },
        timeout: 30000,
      }
    );

    const rawText = response.data?.choices?.[0]?.message?.content;
    const parsed = parseJsonResponse(rawText);

    const content = {
      hook: parsed.hook ? String(parsed.hook).trim() : '',
      instagramCaption: platforms.includes('Instagram') && parsed.instagramCaption
        ? String(parsed.instagramCaption).trim()
        : '',
      linkedinText: platforms.includes('LinkedIn') && parsed.linkedinText
        ? String(parsed.linkedinText).trim()
        : '',
      xText: platforms.includes('X') && parsed.xText
        ? String(parsed.xText).trim()
        : '',
      hashtags: cleanHashtags(parsed.hashtags),
      seoSummary: parsed.seoSummary ? String(parsed.seoSummary).trim() : '',
    };

    return {
      modelUsed: response.data?.model || model,
      content,
    };
  } catch (error) {
    // Handle Groq HTTP errors clearly
    if (error.response) {
      const status = error.response.status;
      const groqMsg = error.response.data?.error?.message || 'Groq API request failed.';

      if (status === 429) {
        const err = new Error('AI rate limit reached. Please wait a moment and try again.');
        err.statusCode = 429;
        throw err;
      }

      if (status === 401) {
        const err = new Error('Invalid GROQ_API_KEY in server/.env.');
        err.statusCode = 502;
        throw err;
      }

      const err = new Error(`Groq API error (${status}): ${groqMsg}`);
      err.statusCode = 502;
      throw err;
    }

    if (error.code === 'ECONNABORTED') {
      const err = new Error('AI request timed out. Please try again.');
      err.statusCode = 504;
      throw err;
    }

    throw error;
  }
}

module.exports = {
  generateSocialContent,
  DEFAULT_MODEL,
};
