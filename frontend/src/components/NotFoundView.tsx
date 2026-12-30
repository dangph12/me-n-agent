import { Button, Center, Paper, Stack, Text, Title } from "@mantine/core";
import { Link } from "@tanstack/react-router";

export function NotFoundView() {
  return (
    <Center
      style={{
        width: "100vw",
        height: "100vh",
        background: "var(--background)",
        padding: 24,
      }}
    >
      <Paper withBorder p="xl" radius="md" maw={420} w="100%" style={{ background: "var(--card)" }}>
        <Stack gap="md">
          <div>
            <Title order={3}>Không tìm thấy trang</Title>
            <Text size="sm" c="dimmed" mt={4}>
              Đường dẫn bạn truy cập không tồn tại trong hệ thống.
            </Text>
          </div>
          <Link to="/" style={{ textDecoration: "none" }}>
            <Button component="span" variant="default">
              Quay lại trang chủ
            </Button>
          </Link>
        </Stack>
      </Paper>
    </Center>
  );
}
