import { Button, Center, Group, Paper, Stack, Text, Title } from "@mantine/core";
import { IconRefresh } from "@tabler/icons-react";
import { type ErrorComponentProps, useRouter } from "@tanstack/react-router";

export function ApiErrorView({ error, reset }: ErrorComponentProps) {
  const router = useRouter();

  const handleRetry = () => {
    reset();
    void router.invalidate();
  };

  return (
    <Center
      style={{
        width: "100vw",
        height: "100vh",
        background: "var(--background)",
        padding: 24,
      }}
    >
      <Paper withBorder p="xl" radius="md" maw={440} w="100%" style={{ background: "var(--card)" }}>
        <Stack gap="md">
          <div>
            <Title order={3}>Không thể tải dữ liệu</Title>
            <Text size="sm" c="dimmed" mt={4}>
              {error instanceof Error
                ? error.message
                : "Đã xảy ra lỗi không mong muốn khi kết nối máy chủ."}
            </Text>
          </div>
          <Group>
            <Button leftSection={<IconRefresh size={15} />} onClick={handleRetry}>
              Thử lại
            </Button>
          </Group>
        </Stack>
      </Paper>
    </Center>
  );
}
