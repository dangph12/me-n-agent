import { Menu, ScrollArea, Text } from "@mantine/core";
import { useQuery, useQueryClient } from "@tanstack/react-query";

import { useApiMutation } from "@/hooks/useApiMutation";
import { automationApi, automationQueries } from "@/lib/automationApi";
import { AVAILABILITY_LABELS } from "@/lib/automationRules";
import { referenceQueries } from "@/lib/referenceQueries";

import { shellQueries } from "../queries/shellQueries";

/** Menu section that lets a presenter act as any technician. */
export function UserSwitcher() {
  const queryClient = useQueryClient();
  const me = useQuery(referenceQueries.me());
  const technicians = useQuery(referenceQueries.technicians());
  const groups = useQuery(referenceQueries.groups());
  const switchUser = useApiMutation({
    mutationFn: automationApi.switchUser,
    successMessage: ({ name }) => `Đang làm việc với tư cách ${name}`,
    onSuccess: (technician) => {
      queryClient.setQueryData(referenceQueries.me().queryKey, technician);
      // These belong to the previous person, so they are cleared instead of shown until reloaded.
      queryClient.removeQueries({ type: "inactive" });
      void queryClient.resetQueries({ queryKey: shellQueries.notifications().queryKey });
      void queryClient.resetQueries({ queryKey: automationQueries.myWork().queryKey });
    },
  });
  const teams = (groups.data ?? [])
    .map(({ id, name }) => ({
      id,
      name,
      members: (technicians.data ?? []).filter(({ groupId }) => groupId === id),
    }))
    .filter(({ members }) => members.length > 0);
  const error = technicians.error ?? groups.error;

  return (
    <>
      <Menu.Label>Đổi người dùng demo</Menu.Label>
      {error && (
        <Text size="xs" c="red" px="sm" pb="xs" role="alert">
          {error.message}
        </Text>
      )}
      <ScrollArea.Autosize mah="min(300px, 45dvh)" type="auto">
        <Menu.RadioGroup value={me.data?.id ?? null} onChange={(id) => switchUser.mutate(id)}>
          {teams.map(({ id, name, members }) => (
            <div key={id} role="group" aria-label={name}>
              <Menu.Label>{name}</Menu.Label>
              {members.map((person) => (
                <Menu.RadioItem
                  key={person.id}
                  value={person.id}
                  closeMenuOnClick
                  disabled={switchUser.isPending}
                  rightSection={
                    <Text size="xs" c="dimmed">
                      {AVAILABILITY_LABELS[person.availability]}
                    </Text>
                  }
                >
                  {person.name}
                </Menu.RadioItem>
              ))}
            </div>
          ))}
        </Menu.RadioGroup>
      </ScrollArea.Autosize>
    </>
  );
}
