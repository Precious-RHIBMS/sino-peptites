export type ChatRole = 'user' | 'model';

export interface ChatMessage {
  id: string;
  role: ChatRole;
  text: string;
  modelLabel?: string;
}

export interface ChatHistoryTurn {
  role: ChatRole;
  text: string;
}

/**
 * Builds an alternating [user, model, ...] history array from successful turns only.
 * Any unpaired user message (without a non-empty model reply) is excluded so
 * failed attempts never produce consecutive user turns in subsequent requests.
 */
export function buildSafeChatHistory(
  messages: readonly ChatMessage[],
  maxTurns: number,
  maxChars: number
): ChatHistoryTurn[] {
  const safeMaxTurns = Math.max(0, Math.floor(maxTurns));
  const safeMaxChars = Math.max(1, Math.floor(maxChars));
  const paired: ChatHistoryTurn[] = [];
  let pendingUser: ChatHistoryTurn | null = null;

  for (const msg of messages) {
    const trimmed = msg.text.trim().slice(0, safeMaxChars);
    if (!trimmed) continue;

    if (msg.role === 'user') {
      pendingUser = { role: 'user', text: trimmed };
    } else if (msg.role === 'model' && pendingUser) {
      paired.push(pendingUser, { role: 'model', text: trimmed });
      pendingUser = null;
    }
  }

  if (safeMaxTurns === 0) return [];
  const sliced = paired.slice(-safeMaxTurns);
  if (sliced.length > 0 && sliced[0].role !== 'user') {
    sliced.shift();
  }
  return sliced;
}

/**
 * Removes an empty assistant placeholder AND its paired user message when a turn
 * fails before producing any response text, preserving all prior successful turns.
 */
export function rollbackFailedTurn(
  messages: readonly ChatMessage[],
  userMsgId: string,
  assistantMsgId: string
): ChatMessage[] {
  const assistantMsg = messages.find((m) => m.id === assistantMsgId);
  const hasAssistantText = Boolean(assistantMsg && assistantMsg.text.trim().length > 0);
  if (hasAssistantText) {
    return [...messages];
  }
  return messages.filter((m) => m.id !== assistantMsgId && m.id !== userMsgId);
}
