type SupabaseColumnError = {
  code?: string;
  message: string;
};

export function isMissingColumnError(error: SupabaseColumnError, column: string) {
  return (
    (error.code === "42703" || error.code === "PGRST204") &&
    error.message.toLowerCase().includes(column.toLowerCase())
  );
}
