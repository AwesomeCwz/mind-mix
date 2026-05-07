import OpenAI from 'openai';

let client: OpenAI | null = null;

function getClient(): OpenAI {
  if (!client) {
    client = new OpenAI({
      baseURL: 'https://dashscope.aliyuncs.com/compatible-mode/v1',
      apiKey: process.env.QWEN_API_KEY || 'dummy',
    });
  }
  return client;
}

const MODEL = process.env.QWEN_MODEL || 'qwen-plus';

export interface ChatMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

export async function chatStream(
  messages: ChatMessage[],
  onChunk: (text: string) => void,
): Promise<string> {
  const stream = await getClient().chat.completions.create({
    model: MODEL,
    messages,
    stream: true,
    temperature: 0.8,
    max_tokens: 500,
  });

  let fullContent = '';
  for await (const chunk of stream) {
    const delta = chunk.choices[0]?.delta?.content || '';
    fullContent += delta;
    onChunk(delta);
  }
  return fullContent;
}

export async function chat(messages: ChatMessage[]): Promise<string> {
  const res = await getClient().chat.completions.create({
    model: MODEL,
    messages,
    temperature: 0.8,
    max_tokens: 500,
  });
  return res.choices[0]?.message?.content || '';
}
