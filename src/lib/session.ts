import { chatStream, ChatMessage } from './qwen';
import { loadSkill } from './nuwa';
import type { Role, DiscussionMode } from '@/types';

export interface SessionConfig {
  mode: DiscussionMode | 'single';
  roles: Role[];
  maxRounds?: number;
  sides?: { pro: Role; con: Role; moderator?: Role };
}

interface Session {
  mode: DiscussionMode | 'single';
  roles: Role[];
  messages: ChatMessage[];
  currentRound: number;
  maxRounds: number;
  sides?: { pro: Role; con: Role; moderator?: Role };
}

export interface SSEEvent {
  type: 'reply' | 'done' | 'system' | 'interrupt';
  role?: string;
  content?: string;
  stage?: string;
  sessionId?: string;
}

// Core: call Qwen with role's skill as system prompt
async function callRole(
  session: Session,
  role: Role,
  options?: { stage?: string; targets?: Role[]; type?: string },
): Promise<string> {
  const skillContent = await loadSkill(role.skillFile);

  let modeInstruction = '';
  switch (session.mode) {
    case 'roundtable':
      const pos = session.roles.indexOf(role) + 1;
      const total = session.roles.length;
      modeInstruction = `你是圆桌讨论的第${pos}/${total}位发言者。请结合前面所有人的观点，补充你的看法或回应他人。发言不超过200字。`;
      break;
    case 'forum':
      if (options?.targets && options.targets.length > 0) {
        const names = options.targets.map(r => r.name).join('、');
        modeInstruction = `你正在回应 ${names} 的观点。可以赞同、反驳或补充。发言不超过200字。`;
      } else {
        modeInstruction = `请自由发言，回应讨论或提出新角度。发言不超过200字。`;
      }
      break;
    case 'debate':
      const stageInstruction = {
        opening: '请阐述你的立场和核心论点。200字以内。',
        rebuttal: '请逐一反驳对方的观点，指出其逻辑漏洞或不足之处。200字以内。',
        free: '快速交锋，简短有力地回应对方。150字以内。',
        closing: '请做总结陈词，重申你的立场并回应对方核心论点。200字以内。',
      };
      modeInstruction = stageInstruction[options?.stage as keyof typeof stageInstruction] || '请发言。';
      break;
    case 'single':
      modeInstruction = '请回应上面的对话。';
      break;
  }

  const systemPrompt = `${skillContent}\n\n---\n当前讨论模式：${session.mode}\n${modeInstruction}`;

  const messages: ChatMessage[] = [
    { role: 'system', content: systemPrompt },
    ...session.messages,
  ];

  return chatStream(messages, () => {});
}

// Main entry point
export async function* runSession(
  userInput: string,
  config: SessionConfig,
): AsyncGenerator<SSEEvent> {
  const session: Session = {
    mode: config.mode,
    roles: config.roles,
    messages: [{ role: 'user', content: userInput }],
    currentRound: 0,
    maxRounds: config.maxRounds || getDefaultMaxRounds(config.mode),
    sides: config.sides,
  };

  switch (config.mode) {
    case 'single':
      yield* runSingle(session);
      break;
    case 'roundtable':
      yield* runRoundTable(session);
      break;
    case 'forum':
      yield* runForum(session);
      break;
    case 'debate':
      yield* runDebate(session);
      break;
  }

  yield { type: 'done', sessionId: generateId() };
}

// ---- Mode: Single Chat ----
async function* runSingle(session: Session): AsyncGenerator<SSEEvent> {
  const role = session.roles[0];
  const content = await callRole(session, role);
  yield { type: 'reply', role: role.name, content };
  session.messages.push({ role: 'assistant', content });
}

// ---- Mode: Round Table ----
async function* runRoundTable(session: Session): AsyncGenerator<SSEEvent> {
  for (let round = 0; round < session.maxRounds; round++) {
    session.currentRound = round + 1;
    for (const role of session.roles) {
      const content = await callRole(session, role);
      yield { type: 'reply', role: role.name, content, stage: `第${round + 1}轮` };
      session.messages.push({ role: 'assistant', content });

      // Silence check
      if (content.length < 20) {
        const recentCount = session.messages.filter(
          m => m.role === 'assistant' && m.content.length < 20
        ).length;
        if (recentCount >= session.roles.length) {
          yield { type: 'system', content: '💤 讨论已趋于平静，到此结束。' };
          return;
        }
      }
    }
  }
}

// ---- Mode: Forum ----
async function* runForum(session: Session): AsyncGenerator<SSEEvent> {
  const counts: Record<string, number> = {};
  session.roles.forEach(r => (counts[r.id] = 0));

  for (let round = 0; round < session.maxRounds; round++) {
    session.currentRound = round + 1;
    const decision = decideNextSpeaker(session, counts);
    if (!decision) {
      yield { type: 'system', content: '💤 讨论已趋于平静，到此结束。' };
      return;
    }

    const { who, targets, type } = decision;
    counts[who.id]++;

    const content = await callRole(session, who, { targets, type });
    yield {
      type: 'reply',
      role: who.name,
      content,
      stage: type === '@mention' && targets?.[0] ? `@${targets[0].name}` : undefined,
    };
    session.messages.push({ role: 'assistant', content });

    // Silence check
    if (content.length < 20) {
      const recentSilent = session.messages.slice(-session.roles.length).every(
        m => m.role === 'assistant' && m.content.length < 20
      );
      if (recentSilent) {
        yield { type: 'system', content: '💤 讨论已趋于平静，到此结束。' };
        return;
      }
    }
  }
}

function decideNextSpeaker(
  session: Session,
  counts: Record<string, number>,
): { who: Role; targets: Role[]; type: string } | null {
  const roles = session.roles;
  if (roles.length === 0) return null;

  // Find roles that haven't spoken too much
  const eligible = roles
    .map(r => ({ role: r, count: counts[r.id] || 0 }))
    .sort((a, b) => a.count - b.count);

  // Prefer responding to the last speaker
  const lastAssistantMsg = [...session.messages].reverse().find(m => m.role === 'assistant');
  if (lastAssistantMsg) {
    // Find which role said this (approximate by matching content start)
    const lastRole = roles.find(r =>
      session.messages.some(m => m.content === lastAssistantMsg.content)
    );
    if (lastRole) {
      const responder = eligible.find(e => e.role.id !== lastRole.id && e.count < 3);
      if (responder) {
        return { who: responder.role, targets: [lastRole], type: 'reply' };
      }
    }
  }

  const next = eligible.find(e => e.count < 3);
  if (next) {
    return { who: next.role, targets: [], type: 'new_topic' };
  }

  return null; // everyone has spoken enough
}

// ---- Mode: Debate ----
async function* runDebate(session: Session): AsyncGenerator<SSEEvent> {
  if (!session.sides) return;
  const { pro, con, moderator } = session.sides;

  // Stage 1: Opening
  for (const [side, role] of [['正方', pro], ['反方', con]] as [string, Role][]) {
    const content = await callRole(session, role, { stage: 'opening' });
    yield { type: 'reply', role: role.name, content, stage: `立论(${side})` };
    session.messages.push({ role: 'assistant', content });
  }

  // Stage 2: Rebuttal
  for (const [side, role] of [['正方', pro], ['反方', con]] as [string, Role][]) {
    const content = await callRole(session, role, { stage: 'rebuttal' });
    yield { type: 'reply', role: role.name, content, stage: `驳论(${side})` };
    session.messages.push({ role: 'assistant', content });
  }

  // Stage 3: Free debate
  for (let i = 0; i < 4; i++) {
    const role = i % 2 === 0 ? pro : con;
    const side = i % 2 === 0 ? '正方' : '反方';
    const content = await callRole(session, role, { stage: 'free' });
    yield { type: 'reply', role: role.name, content, stage: `自由辩(${side})` };
    session.messages.push({ role: 'assistant', content });

    if (content.length < 20) {
      yield { type: 'system', content: '💤 交锋已趋于平静，进入总结阶段。' };
      break;
    }
  }

  // Stage 4: Closing
  for (const [side, role] of [['反方', con], ['正方', pro]] as [string, Role][]) {
    const content = await callRole(session, role, { stage: 'closing' });
    yield { type: 'reply', role: role.name, content, stage: `总结(${side})` };
    session.messages.push({ role: 'assistant', content });
  }

  // Moderator comment (if exists)
  if (moderator) {
    const content = await callRole(session, moderator, { stage: 'moderator' });
    yield { type: 'reply', role: moderator.name, content, stage: '主持点评' };
    session.messages.push({ role: 'assistant', content });
  }
}

// ---- Helpers ----
function getDefaultMaxRounds(mode: string): number {
  switch (mode) {
    case 'roundtable':
      return 2;
    case 'forum':
      return 5;
    default:
      return 3;
  }
}

function generateId(): string {
  return Math.random().toString(36).substring(2, 10);
}
