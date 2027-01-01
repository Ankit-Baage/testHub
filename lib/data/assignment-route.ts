/** The registry ID is globally unique and is also the visible assignment ID. */
export function assignmentDetailHref(publicId: number): string {
  if (!Number.isSafeInteger(publicId) || publicId < 1) throw new Error("Assignment ID must be a positive safe integer.");
  return `/assignments/${publicId}`;
}
