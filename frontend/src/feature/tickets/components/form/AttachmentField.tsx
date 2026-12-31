import { ActionIcon, Group, Input, Stack, Text } from "@mantine/core";
import { Dropzone } from "@mantine/dropzone";
import { notifications } from "@mantine/notifications";
import { IconPaperclip, IconUpload, IconX } from "@tabler/icons-react";

import { formatFileSize } from "@/lib/format";
import type { Attachment } from "@/types/ticket";

const MAX_FILE_BYTES = 10 * 1024 * 1024;

interface AttachmentFieldProps {
  value: Attachment[];
  onChange: (attachments: Attachment[]) => void;
}

/** Keeps the name and size of each file; the demo has nowhere to store the content. */
export function AttachmentField({ value, onChange }: AttachmentFieldProps) {
  return (
    <Input.Wrapper label="Tệp đính kèm" description="Bản demo chỉ lưu tên và dung lượng tệp">
      <Dropzone
        mt={6}
        p="md"
        maxSize={MAX_FILE_BYTES}
        onDrop={(files) => {
          const added = files.map(({ name, size }) => ({ name, size }));
          const names = new Set(added.map((file) => file.name));
          onChange([...value.filter((file) => !names.has(file.name)), ...added]);
        }}
        onReject={() =>
          notifications.show({
            color: "red",
            title: "Tệp chưa được thêm",
            message: `Mỗi tệp tối đa ${formatFileSize(MAX_FILE_BYTES)}.`,
          })
        }
      >
        <Group gap="xs" justify="center">
          <IconUpload size={18} aria-hidden="true" />
          <Text size="sm">Kéo tệp vào đây hoặc bấm để chọn, tối đa 10 MB</Text>
        </Group>
      </Dropzone>
      {value.length > 0 && (
        <Stack gap={4} mt="xs">
          {value.map(({ name, size }) => (
            <Group key={name} gap="xs" wrap="nowrap">
              <IconPaperclip size={14} aria-hidden="true" />
              <Text size="sm" truncate>
                {name}
              </Text>
              <Text size="xs" c="dimmed" style={{ whiteSpace: "nowrap" }}>
                {formatFileSize(size)}
              </Text>
              <ActionIcon
                size="sm"
                variant="subtle"
                aria-label={`Bỏ tệp ${name}`}
                onClick={() => onChange(value.filter((file) => file.name !== name))}
              >
                <IconX size={13} />
              </ActionIcon>
            </Group>
          ))}
        </Stack>
      )}
    </Input.Wrapper>
  );
}
