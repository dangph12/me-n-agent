import { Button, Group, Stack } from "@mantine/core";
import { modals } from "@mantine/modals";
import type { ReactNode } from "react";

interface DialogFormProps {
  submitLabel: string;
  isPending: boolean;
  isDisabled?: boolean;
  isDanger?: boolean;
  onSubmit: () => void;
  children: ReactNode;
}

/** Body of a dialog opened with `modals.open`: fields, then cancel and submit. */
export function DialogForm({
  submitLabel,
  isPending,
  isDisabled,
  isDanger,
  onSubmit,
  children,
}: DialogFormProps) {
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        onSubmit();
      }}
    >
      <Stack gap="md">
        {children}
        <Group justify="flex-end" gap="xs">
          <Button variant="default" onClick={() => modals.closeAll()}>
            Hủy
          </Button>
          <Button
            type="submit"
            color={isDanger ? "red" : undefined}
            loading={isPending}
            disabled={isDisabled}
          >
            {submitLabel}
          </Button>
        </Group>
      </Stack>
    </form>
  );
}
