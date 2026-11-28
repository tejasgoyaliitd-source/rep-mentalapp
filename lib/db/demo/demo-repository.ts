import { type Repository, RepositoryError, type TaskDetail } from "@/lib/db/repository";
import { safeStorage } from "@/lib/db/safe-storage";
import { DEMO_USER_ID, SEED_VERSION } from "@/lib/db/demo/constants";
import {
  type AttemptPatch,
  type Dataset,
  DatasetSchema,
  type FsrsState,
  type NewAttempt,
  type NewComparison,
  type NewProfileSnapshot,
  type NewRecallCard,
  type NewSparTurn,
  type NewTask,
  type NewUnpluggedRep,
  type TableName,
  TABLES,
  type TaskPatch,
  type UserPatch,
} from "@/types";

const STORAGE_KEY = "reps:demo-data";

interface StoredPayload {
  version: number;
  data: unknown;
}

const byCreatedAt = <T extends { created_at: string }>(a: T, b: T) =>
  a.created_at.localeCompare(b.created_at);

const now = () => new Date().toISOString();
const newId = () => crypto.randomUUID();

/**
 * Zero-backend repo for the seeded demo account.
 * Lives in memory; every write is mirrored to localStorage (best effort) so the demo
 * survives a refresh. If storage is blocked, it still works, it just resets on reload.
 */
export class DemoRepository implements Repository {
  readonly mode = "demo" as const;
  private readonly userId = DEMO_USER_ID;

  // Loaded on first use, so pages that never touch data (the landing page) don't pay for it.
  private data!: Dataset;
  private loading: Promise<void> | null = null;

  /** Read local storage (validated), or build the seed. The seed module is imported on demand. */
  private ensure(): Promise<void> {
    this.loading ??= (async () => {
      const raw = safeStorage.get(STORAGE_KEY);
      if (raw) {
        try {
          const payload = JSON.parse(raw) as StoredPayload;
          if (payload.version === SEED_VERSION) {
            const parsed = DatasetSchema.safeParse(payload.data);
            if (parsed.success) {
              this.data = parsed.data;
              return;
            }
          }
        } catch {
          // corrupt JSON: fall through to a fresh seed
        }
      }
      const { buildSeedDataset } = await import("@/lib/db/seed");
      this.data = buildSeedDataset();
      this.persist();
    })();
    return this.loading;
  }

  /** Throw away local changes and start again from the seed. */
  async reset(): Promise<void> {
    const { buildSeedDataset } = await import("@/lib/db/seed");
    this.data = buildSeedDataset();
    this.loading = Promise.resolve();
    this.persist();
  }

  private persist(): void {
    safeStorage.set(STORAGE_KEY, JSON.stringify({ version: SEED_VERSION, data: this.data }));
  }

  private ownsTask(taskId: string): boolean {
    return this.data.tasks.some((t) => t.id === taskId && t.user_id === this.userId);
  }

  private requireOwnTask(taskId: string): void {
    if (!this.ownsTask(taskId)) throw new RepositoryError(`Task ${taskId} not found`);
  }

  // ── users ──
  async getCurrentUser() {
    await this.ensure();
    return this.data.users.find((u) => u.id === this.userId) ?? null;
  }

  async updateUser(patch: UserPatch) {
    await this.ensure();
    const user = await this.getCurrentUser();
    if (!user) throw new RepositoryError("Demo user missing");
    const updated = { ...user, ...patch };
    this.data.users = this.data.users.map((u) => (u.id === user.id ? updated : u));
    this.persist();
    return updated;
  }

  // ── tasks ──
  async listTasks(opts: { since?: string; limit?: number } = {}) {
    await this.ensure();
    const tasks = this.data.tasks
      .filter((t) => t.user_id === this.userId && (!opts.since || t.created_at >= opts.since))
      .sort((a, b) => byCreatedAt(b, a));
    return opts.limit ? tasks.slice(0, opts.limit) : tasks;
  }

  async getTaskDetail(taskId: string): Promise<TaskDetail | null> {
    await this.ensure();
    const task = this.data.tasks.find((t) => t.id === taskId && t.user_id === this.userId);
    if (!task) return null;
    return {
      task,
      attempts: this.data.attempts.filter((a) => a.task_id === taskId).sort(byCreatedAt),
      sparTurns: this.data.spar_turns.filter((s) => s.task_id === taskId).sort(byCreatedAt),
      comparison: this.data.comparisons.find((c) => c.task_id === taskId) ?? null,
    };
  }

  async createTask(input: NewTask) {
    await this.ensure();
    const task = { ...input, id: newId(), user_id: this.userId, created_at: now() };
    this.data.tasks.push(task);
    this.persist();
    return task;
  }

  async updateTask(taskId: string, patch: TaskPatch) {
    await this.ensure();
    this.requireOwnTask(taskId);
    let updated = this.data.tasks.find((t) => t.id === taskId)!;
    updated = { ...updated, ...patch };
    this.data.tasks = this.data.tasks.map((t) => (t.id === taskId ? updated : t));
    this.persist();
    return updated;
  }

  // ── attempts / spar / comparisons ──
  private ownTaskIds(): Set<string> {
    return new Set(this.data.tasks.filter((t) => t.user_id === this.userId).map((t) => t.id));
  }

  async listAttempts() {
    await this.ensure();
    const ids = this.ownTaskIds();
    return this.data.attempts.filter((a) => ids.has(a.task_id)).sort(byCreatedAt);
  }

  async listComparisons() {
    await this.ensure();
    const ids = this.ownTaskIds();
    return this.data.comparisons.filter((c) => ids.has(c.task_id)).sort(byCreatedAt);
  }

  async deleteAllMyData() {
    await this.ensure();
    // Demo: "delete" = wipe local changes and reseed, so the demo keeps working.
    await this.reset();
  }

  async scrubTaskText(taskId: string) {
    await this.ensure();
    this.requireOwnTask(taskId);
    this.data.attempts = this.data.attempts.map((a) =>
      a.task_id === taskId ? { ...a, text: "" } : a,
    );
    this.data.spar_turns = this.data.spar_turns.map((t) =>
      t.task_id === taskId ? { ...t, content: "", payload: null } : t,
    );
    this.data.comparisons = this.data.comparisons.map((c) =>
      c.task_id === taskId ? { ...c, final_text: null } : c,
    );
    this.persist();
  }

  async addAttempt(input: NewAttempt) {
    await this.ensure();
    this.requireOwnTask(input.task_id);
    const attempt = { ...input, id: newId(), created_at: now() };
    this.data.attempts.push(attempt);
    this.persist();
    return attempt;
  }

  async updateAttempt(attemptId: string, patch: AttemptPatch) {
    await this.ensure();
    const current = this.data.attempts.find((a) => a.id === attemptId);
    if (!current) throw new RepositoryError(`Attempt ${attemptId} not found`);
    this.requireOwnTask(current.task_id);
    const updated = { ...current, ...patch };
    this.data.attempts = this.data.attempts.map((a) => (a.id === attemptId ? updated : a));
    this.persist();
    return updated;
  }

  async addSparTurn(input: NewSparTurn) {
    await this.ensure();
    this.requireOwnTask(input.task_id);
    const turn = { ...input, id: newId(), created_at: now() };
    this.data.spar_turns.push(turn);
    this.persist();
    return turn;
  }

  async saveComparison(input: NewComparison) {
    await this.ensure();
    this.requireOwnTask(input.task_id);
    const existing = this.data.comparisons.find((c) => c.task_id === input.task_id);
    const row = existing ? { ...existing, ...input } : { ...input, id: newId(), created_at: now() };
    this.data.comparisons = [
      ...this.data.comparisons.filter((c) => c.task_id !== input.task_id),
      row,
    ];
    this.persist();
    return row;
  }

  // ── unplugged ──
  async listUnpluggedReps() {
    await this.ensure();
    return this.data.unplugged_reps.filter((r) => r.user_id === this.userId).sort(byCreatedAt);
  }

  async saveUnpluggedRep(input: NewUnpluggedRep) {
    await this.ensure();
    const existing = this.data.unplugged_reps.find(
      (r) => r.user_id === this.userId && r.week === input.week,
    );
    const row = existing
      ? { ...existing, ...input }
      : { ...input, id: newId(), user_id: this.userId, created_at: now() };
    this.data.unplugged_reps = [...this.data.unplugged_reps.filter((r) => r.id !== row.id), row];
    this.persist();
    return row;
  }

  // ── profile snapshots ──
  async listProfileSnapshots(opts: { since?: string } = {}) {
    await this.ensure();
    return this.data.profile_snapshots
      .filter((s) => s.user_id === this.userId && (!opts.since || s.date >= opts.since))
      .sort((a, b) => a.date.localeCompare(b.date));
  }

  async saveProfileSnapshot(input: NewProfileSnapshot) {
    await this.ensure();
    const existing = this.data.profile_snapshots.find(
      (s) => s.user_id === this.userId && s.date === input.date,
    );
    const row = existing
      ? { ...existing, ...input }
      : { ...input, id: newId(), user_id: this.userId };
    this.data.profile_snapshots = [
      ...this.data.profile_snapshots.filter((s) => s.id !== row.id),
      row,
    ];
    this.persist();
    return row;
  }

  // ── recall cards ──
  async listRecallCards(opts: { dueBefore?: string } = {}) {
    await this.ensure();
    const cutoff = opts.dueBefore ? Date.parse(opts.dueBefore) : null;
    return this.data.recall_cards
      .filter(
        (c) =>
          c.user_id === this.userId && (cutoff === null || Date.parse(c.fsrs_state.due) <= cutoff),
      )
      .sort(byCreatedAt);
  }

  async createRecallCard(input: NewRecallCard) {
    await this.ensure();
    if (input.task_id) this.requireOwnTask(input.task_id);
    const card = { ...input, id: newId(), user_id: this.userId, created_at: now() };
    this.data.recall_cards.push(card);
    this.persist();
    return card;
  }

  async updateRecallCard(cardId: string, fsrsState: FsrsState) {
    await this.ensure();
    const card = this.data.recall_cards.find((c) => c.id === cardId && c.user_id === this.userId);
    if (!card) throw new RepositoryError(`Recall card ${cardId} not found`);
    const updated = { ...card, fsrs_state: fsrsState };
    this.data.recall_cards = this.data.recall_cards.map((c) => (c.id === cardId ? updated : c));
    this.persist();
    return updated;
  }

  async countRows() {
    await this.ensure();
    return Object.fromEntries(TABLES.map((t) => [t, this.data[t].length])) as Record<
      TableName,
      number
    >;
  }
}
