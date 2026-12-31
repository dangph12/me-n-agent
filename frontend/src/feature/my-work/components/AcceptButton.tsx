import { Button } from "@mantine/core";

import { useApiMutation } from "@/hooks/useApiMutation";

interface AcceptButtonProps {
  /** Ticket or issue being taken, read out with the button and shown once it is done. */
  subject: string;
  accept: () => Promise<unknown>;
}

export function AcceptButton({ subject, accept }: AcceptButtonProps) {
  const submit = useApiMutation({ mutationFn: accept, successMessage: `Bạn đã nhận ${subject}` });
  return (
    <Button
      size="compact-sm"
      loading={submit.isPending}
      onClick={() => submit.mutate()}
      aria-label={`Nhận xử lý ${subject}`}
    >
      Nhận xử lý
    </Button>
  );
}
