import type { PostgrestError, SupabaseClient } from "@supabase/supabase-js";
import type { z } from "zod";

import { type Repository, RepositoryError, type TaskDetail } from "@/lib/db/repository";
import {
  type AttemptPatch,
  AttemptSchema,
  ComparisonSchema,
  type FsrsState,
  type NewAttempt,
  type NewComparison,
  type NewProfileSnapshot,
  type NewRecallCard,
  type NewSparTurn,
  type NewTask,
  type NewUnpluggedRep,
  ProfileSnapshotSchema,
  RecallCardSchema,
  SparTurnSchema,
  type TableName,
  TABLES,
  type TaskPatch,
  TaskSchema,
  UnpluggedRepSchema,
  UserSchema,
  type UserPatch,
} from "@/types";

interface Result {
  data: unknown;
  error: PostgrestError | null;
}

/** Unwrap a PostgREST result and validate it against the row schema. */
function parse<S extends z.ZodType>(schema: S, { data, error }: Result, what: string): z.infer<S> {
  if (error) throw new RepositoryError(`${what}: ${error.message}`, { cause: error });
  const parsed = schema.safeParse(data);
  if (!parsed.success) {
    throw new RepositoryError(`${what}: row did not match schema`, { cause: parsed.error });
  }
  return parsed.data;
}

/**
 * Real-user repo. Runs in the browser with the anon key + the user's session;
 * RLS (supabase/migrations/*_rls.sql) makes sure every query only sees their rows.
 */
export class SupabaseRepository implements Repository {
  readonly mode = "supabase" as const;

  constructor(private readonly db: SupabaseClient) {}

  private async userId(): Promise<string> {
    const { data, error } = await this.db.auth.getUser();
    if (error || !data.user) throw new RepositoryError("Not signed in", { cause: error });
    return data.user.id;
  }

  // ── users ──
  async getCurrentUser() {
    const { data: auth } = await this.db.auth.getUser();
    if (!auth.user) return null;
    const res = await this.db.from("users").select("*").eq("id", auth.user.id).maybeSingle();
    return parse(UserSchema.nullable(), res, "getCurrentUser");
  }

  async updateUser(patch: UserPatch) {
    const id = await this.userId();
    const res = await this.db.from("users").update(patch).eq("id", id).select().single();
    return parse(UserSchema, res, "updateUser");
  }

  // ── tasks ──
  async listTasks(opts: { since?: string; limit?: number } = {}) {
    let q = this.db.from("tasks").select("*").order("created_at", { ascending: false });
    if (opts.since) q = q.gte("created_at", opts.since);
    if (opts.limit) q = q.limit(opts.limit);
    return parse(TaskSchema.array(), await q, "listTasks");
  }

  async getTaskDetail(taskId: string): Promise<TaskDetail | null> {
    const taskRes = await this.db.from("tasks").select("*").eq("id", taskId).maybeSingle();
    const task = parse(TaskSchema.nullable(), taskRes, "getTaskDetail");
    if (!task) return null;

    const [attempts, turns, comparison] = await Promise.all([
      this.db.from("attempts").select("*").eq("task_id", taskId).order("created_at"),
      this.db.from("spar_turns").select("*").eq("task_id", taskId).order("created_at"),
      this.db.from("comparisons").select("*").eq("task_id", taskId).maybeSingle(),
    ]);
    return {
      task,
      attempts: parse(AttemptSchema.array(), attempts, "attempts"),
      sparTurns: parse(SparTurnSchema.array(), turns, "spar_turns"),
      comparison: parse(ComparisonSchema.nullable(), comparison, "comparison"),
    };
  }

  async createTask(input: NewTask) {
    const user_id = await this.userId();
    const res = await this.db
      .from("tasks")
      .insert({ ...input, user_id })
      .select()
      .single();
    return parse(TaskSchema, res, "createTask");
  }

  async updateTask(taskId: string, patch: TaskPatch) {
    const res = await this.db.from("tasks").update(patch).eq("id", taskId).select().single();
    return parse(TaskSchema, res, "updateTask");
  }

  // ── attempts / spar / comparisons ──
  async listAttempts() {
    const res = await this.db.from("attempts").select("*").order("created_at");
    return parse(AttemptSchema.array(), res, "listAttempts");
  }

  async listComparisons() {
    const res = await this.db.from("comparisons").select("*").order("created_at");
    return parse(ComparisonSchema.array(), res, "listComparisons");
  }

  async deleteAllMyData() {
    const id = await this.userId();
    // Child rows cascade from tasks. The auth account itself needs the service role
    // (a server function), so it's left in place; the app data is gone.
    for (const table of ["recall_cards", "unplugged_reps", "profile_snapshots", "tasks"] as const) {
      const { error } = await this.db.from(table).delete().eq("user_id", id);
      if (error) throw new RepositoryError(`delete ${table}: ${error.message}`, { cause: error });
    }
  }

  async scrubTaskText(taskId: string) {
    const steps = await Promise.all([
      this.db.from("attempts").update({ text: "" }).eq("task_id", taskId),
      this.db.from("spar_turns").update({ content: "", payload: null }).eq("task_id", taskId),
      this.db.from("comparisons").update({ final_text: null }).eq("task_id", taskId),
    ]);
    const failed = steps.find((s) => s.error);
    if (failed?.error)
      throw new RepositoryError(`scrub: ${failed.error.message}`, { cause: failed.error });
  }

  async addAttempt(input: NewAttempt) {
    const res = await this.db.from("attempts").insert(input).select().single();
    return parse(AttemptSchema, res, "addAttempt");
  }

  async updateAttempt(attemptId: string, patch: AttemptPatch) {
    const res = await this.db.from("attempts").update(patch).eq("id", attemptId).select().single();
    return parse(AttemptSchema, res, "updateAttempt");
  }

  async addSparTurn(input: NewSparTurn) {
    const res = await this.db.from("spar_turns").insert(input).select().single();
    return parse(SparTurnSchema, res, "addSparTurn");
  }

  async saveComparison(input: NewComparison) {
    const res = await this.db
      .from("comparisons")
      .upsert(input, { onConflict: "task_id" })
      .select()
      .single();
    return parse(ComparisonSchema, res, "saveComparison");
  }

  // ── unplugged ──
  async listUnpluggedReps() {
    const res = await this.db.from("unplugged_reps").select("*").order("created_at");
    return parse(UnpluggedRepSchema.array(), res, "listUnpluggedReps");
  }

  async saveUnpluggedRep(input: NewUnpluggedRep) {
    const user_id = await this.userId();
    const res = await this.db
      .from("unplugged_reps")
      .upsert({ ...input, user_id }, { onConflict: "user_id,week" })
      .select()
      .single();
    return parse(UnpluggedRepSchema, res, "saveUnpluggedRep");
  }

  // ── profile snapshots ──
  async listProfileSnapshots(opts: { since?: string } = {}) {
    let q = this.db.from("profile_snapshots").select("*").order("date");
    if (opts.since) q = q.gte("date", opts.since);
    return parse(ProfileSnapshotSchema.array(), await q, "listProfileSnapshots");
  }

  async saveProfileSnapshot(input: NewProfileSnapshot) {
    const user_id = await this.userId();
    const res = await this.db
      .from("profile_snapshots")
      .upsert({ ...input, user_id }, { onConflict: "user_id,date" })
      .select()
      .single();
    return parse(ProfileSnapshotSchema, res, "saveProfileSnapshot");
  }

  // ── recall cards ──
  async listRecallCards(opts: { dueBefore?: string } = {}) {
    const res = await this.db.from("recall_cards").select("*").order("created_at");
    const cards = parse(RecallCardSchema.array(), res, "listRecallCards");
    // `due` lives inside jsonb; filter client-side to avoid comparing timestamps as text.
    if (!opts.dueBefore) return cards;
    const cutoff = Date.parse(opts.dueBefore);
    return cards.filter((c) => Date.parse(c.fsrs_state.due) <= cutoff);
  }

  async createRecallCard(input: NewRecallCard) {
    const user_id = await this.userId();
    const res = await this.db
      .from("recall_cards")
      .insert({ ...input, user_id })
      .select()
      .single();
    return parse(RecallCardSchema, res, "createRecallCard");
  }

  async updateRecallCard(cardId: string, fsrsState: FsrsState) {
    const res = await this.db
      .from("recall_cards")
      .update({ fsrs_state: fsrsState })
      .eq("id", cardId)
      .select()
      .single();
    return parse(RecallCardSchema, res, "updateRecallCard");
  }

  async countRows() {
    const counts = await Promise.all(
      TABLES.map(async (table) => {
        const { count, error } = await this.db
          .from(table)
          .select("*", { count: "exact", head: true });
        if (error) throw new RepositoryError(`count ${table}: ${error.message}`, { cause: error });
        return [table, count ?? 0] as const;
      }),
    );
    return Object.fromEntries(counts) as Record<TableName, number>;
  }
}
