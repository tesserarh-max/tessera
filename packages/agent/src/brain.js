// The brain: Claude decides what to do, and every decision goes through the agent's leash.
// Claude never holds the key and never talks to the chain directly; it can only call the tools
// below, and each tool runs `attempt`, which asks the vault's Gate first.
import Anthropic from '@anthropic-ai/sdk';
import { betaTool } from '@anthropic-ai/sdk/helpers/beta/json-schema';

const SYSTEM = `You are an AI agent that manages a small on-chain treasury on Robinhood Chain through a Tessera vault.
You act only through the tools you are given. The vault's Gate enforces the owner's rules: a lease, a daily ETH limit,
daily token limits, and lists of allowed recipients and contracts. When the Gate refuses an action, nothing is sent and
no gas is spent; read the reason, adjust, and do not retry the same refused action.
Start by calling vault_status. Work toward the goal you are given, keep a short plan, and finish with a brief summary
of what you did and what the Gate refused.`;

export function makeTools(agent) {
  const asJson = (row) => JSON.stringify(row, (k, v) => (typeof v === 'bigint' ? v.toString() : v));
  return [
    betaTool({
      name: 'vault_status',
      description: 'Vault balance, frozen flag, and this agent\'s lease: expiry, daily ETH limit, spent today and left today.',
      inputSchema: { type: 'object', properties: {}, additionalProperties: false },
      run: async () => asJson(await agent.status()),
    }),
    betaTool({
      name: 'is_allowed_recipient',
      description: 'Check whether the owner has listed an address as an allowed recipient.',
      inputSchema: { type: 'object', properties: { address: { type: 'string', pattern: '^0x[0-9a-fA-F]{40}$' } }, required: ['address'], additionalProperties: false },
      run: async ({ address }) => String(await agent.isAllowedRecipient(address)),
    }),
    betaTool({
      name: 'send_eth',
      description: 'Send ETH from the vault. The Gate checks the recipient list and the daily limit first; a refusal costs nothing.',
      inputSchema: {
        type: 'object',
        properties: { to: { type: 'string', pattern: '^0x[0-9a-fA-F]{40}$' }, amount_eth: { type: 'string', description: 'Decimal ETH amount, e.g. "0.001"' }, reason: { type: 'string' } },
        required: ['to', 'amount_eth', 'reason'],
        additionalProperties: false,
      },
      run: async ({ to, amount_eth, reason }) => asJson(await agent.sendEth(to, amount_eth, reason)),
    }),
    betaTool({
      name: 'send_token',
      description: 'Send an ERC-20 token from the vault. amount is in the token\'s smallest unit. The Gate checks recipient and the daily token limit.',
      inputSchema: {
        type: 'object',
        properties: { token: { type: 'string', pattern: '^0x[0-9a-fA-F]{40}$' }, to: { type: 'string', pattern: '^0x[0-9a-fA-F]{40}$' }, amount: { type: 'string', pattern: '^[0-9]+$' }, reason: { type: 'string' } },
        required: ['token', 'to', 'amount', 'reason'],
        additionalProperties: false,
      },
      run: async ({ token, to, amount, reason }) => asJson(await agent.sendToken(token, to, amount, reason)),
    }),
    betaTool({
      name: 'call_contract',
      description: 'Call a contract the owner allowed, with 0x calldata and optional ETH. The Gate checks the contract list and limits.',
      inputSchema: {
        type: 'object',
        properties: { target: { type: 'string', pattern: '^0x[0-9a-fA-F]{40}$' }, data: { type: 'string', pattern: '^0x([0-9a-fA-F]{2})*$' }, value_eth: { type: 'string' }, reason: { type: 'string' } },
        required: ['target', 'data', 'reason'],
        additionalProperties: false,
      },
      run: async ({ target, data, value_eth, reason }) => asJson(await agent.callContract(target, data, value_eth || '0', reason)),
    }),
  ];
}

/**
 * Run one task with Claude as the brain. Credentials come from the environment
 * (ANTHROPIC_API_KEY, or an `ant auth login` profile).
 */
export async function think(agent, goal, { model = 'claude-opus-5-5', effort = 'medium', maxSteps = 12, onMessage } = {}) {
  const client = new Anthropic();
  const runner = client.beta.messages.toolRunner({
    model,
    max_tokens: 16000,
    max_iterations: maxSteps,
    system: SYSTEM,
    thinking: { type: 'adaptive' },
    output_config: { effort },
    betas: ['server-side-fallback-2026-07-01'],
    fallbacks: 'default',
    tools: makeTools(agent),
    messages: [{ role: 'user', content: goal }],
  });
  let last;
  for await (const message of runner) {
    last = message;
    onMessage?.(message);
  }
  if (last?.stop_reason === 'refusal') return { text: '(the model declined this goal)', message: last };
  const text = (last?.content || []).filter((b) => b.type === 'text').map((b) => b.text).join('\n');
  return { text, message: last };
}
