// Shared between server actions and the client form wrapper. Keep this module
// free of server-only imports so it can be used on both sides of the boundary.

export type ActionState = {
  ok: boolean;
  message?: string;
};

export const idleActionState: ActionState = { ok: false };

export function actionSuccess(message: string): ActionState {
  return { ok: true, message };
}

export function actionFailure(message: string): ActionState {
  return { ok: false, message };
}
