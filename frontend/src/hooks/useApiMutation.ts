import { notifications } from "@mantine/notifications";
import { useMutation, useQueryClient } from "@tanstack/react-query";

interface ApiMutationOptions<Result, Variables> {
  mutationFn: (variables: Variables) => Promise<Result>;
  /** Leave out when the screen already shows the outcome. */
  successMessage?: string | ((result: Result) => string);
  onSuccess?: (result: Result) => void;
}

/** Mutation with the toasts every action shares, followed by a refresh of what is on screen. */
export function useApiMutation<Result, Variables = void>({
  mutationFn,
  successMessage,
  onSuccess,
}: ApiMutationOptions<Result, Variables>) {
  const queryClient = useQueryClient();
  return useMutation<Result, Error, Variables>({
    mutationFn,
    onSuccess: (result) => {
      // shortcut: a change on one screen can move numbers on any other, so everything on screen
      // reloads; narrow this by query key once a real backend makes those reloads expensive.
      void queryClient.invalidateQueries();
      const message =
        typeof successMessage === "function" ? successMessage(result) : successMessage;
      if (message) notifications.show({ color: "green", message });
      onSuccess?.(result);
    },
    onError: (error) => {
      notifications.show({ color: "red", title: "Chưa thực hiện được", message: error.message });
    },
  });
}
