import type {
  Attempt,
  AttemptPatch,
  Comparison,
  FsrsState,
  NewAttempt,
  NewComparison,
  NewProfileSnapshot,
  NewRecallCard,
  NewSparTurn,
  NewTask,
  NewUnpluggedRep,
  ProfileSnapshot,
  RecallCard,
  SparTurn,
  TableName,
  Task,
  TaskPatch,
  UnpluggedRep,
  User,
  UserPatch,
} from "@/types";

export type DataMode = "demo" | "supabase";

/** A task with everything that hangs off it, for the spar / compare / journal screens. */
export interface TaskDetail {
  task: Task;
  attempts: Attempt[];
  sparTurns: SparTurn[];
  comparison: Comparison | null;
}

/**
 * The one data API the app talks to. Two implementations:
 * - SupabaseRepository: real signed-in users, RLS-scoped.
 * - DemoRepository: zero backend, seeded "tejas" account, in memory + localStorage.
 *
 * Every method is scoped to the current user; callers never pass a user_id.
 * Lists come back oldest first unless noted.
 */
export interface Repository {
  readonly mode: DataMode;

  getCurrentUser(): Promise<User | null>;
  updateUser(patch: UserPatch): Promise<User>;

  /** Newest first. */
  listTasks(opts?: { since?: string; limit?: number }): Promise<Task[]>;
  getTaskDetail(taskId: string): Promise<TaskDetail | null>;
  createTask(input: NewTask): Promise<Task>;
  updateTask(taskId: string, patch: TaskPatch): Promise<Task>;

  /** All attempts / comparisons on the current user's tasks (for gym, fitness, journal, metrics). */
  listAttempts(): Promise<Attempt[]>;
  listComparisons(): Promise<Comparison[]>;
  /** Delete every row the current user owns ("delete my data"). */
  deleteAllMyData(): Promise<void>;
  /** Privacy: blank out draft text on a finished task (keeps scores + takeaway). */
  scrubTaskText(taskId: string): Promise<void>;

  addAttempt(input: NewAttempt): Promise<Attempt>;
  /** Autosave + judge results on the First thought screen update one working attempt in place. */
  updateAttempt(attemptId: string, patch: AttemptPatch): Promise<Attempt>;
  addSparTurn(input: NewSparTurn): Promise<SparTurn>;
  /** Upserts on task_id (one comparison per task). */
  saveComparison(input: NewComparison): Promise<Comparison>;

  listUnpluggedReps(): Promise<UnpluggedRep[]>;
  /** Upserts on week. */
  saveUnpluggedRep(input: NewUnpluggedRep): Promise<UnpluggedRep>;

  listProfileSnapshots(opts?: { since?: string }): Promise<ProfileSnapshot[]>;
  /** Upserts on date. */
  saveProfileSnapshot(input: NewProfileSnapshot): Promise<ProfileSnapshot>;

  /** `dueBefore` (ISO timestamp) returns only cards due at or before it. */
  listRecallCards(opts?: { dueBefore?: string }): Promise<RecallCard[]>;
  createRecallCard(input: NewRecallCard): Promise<RecallCard>;
  updateRecallCard(cardId: string, fsrsState: FsrsState): Promise<RecallCard>;

  /** Row counts per table visible to the current user. Used by /dev/data. */
  countRows(): Promise<Record<TableName, number>>;
}

export class RepositoryError extends Error {
  constructor(message: string, options?: { cause?: unknown }) {
    super(message, options);
    this.name = "RepositoryError";
  }
}
