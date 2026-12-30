import { Fragment, useState, type SubmitEvent } from "react";
import {
  ActionIcon,
  Box,
  Button,
  Group,
  Image,
  Input,
  Paper,
  Stack,
  Text,
  TextInput,
  Textarea,
} from "@mantine/core";
import { Dropzone, IMAGE_MIME_TYPE, type FileRejection } from "@mantine/dropzone";
import { Trash, Upload } from "@phosphor-icons/react";
import { z } from "zod";
import classes from "./App.module.css";

const MAX_IMAGE_SIZE = 5 * 1024 ** 2;

const returnRequestSchema = z.object({
  orderNumber: z.string().trim().min(1, "Nhập mã đơn hàng."),
  product: z.string().trim().min(1, "Nhập tên sản phẩm."),
  reason: z.string().trim().min(1, "Nhập lý do đổi trả."),
});

type ReturnRequest = z.infer<typeof returnRequestSchema>;
type ReturnRequestErrors = Partial<Record<keyof ReturnRequest, string>>;
type Photo = { file: File; url: string };

function rejectionMessage(rejections: FileRejection[]) {
  switch (rejections[0]?.errors[0]?.code) {
    case "file-invalid-type":
      return "Chỉ nhận ảnh PNG hoặc JPEG.";
    case "file-too-large":
      return "Ảnh vượt quá 5 MB.";
    case "too-many-files":
      return "Chỉ đính kèm một ảnh.";
    default:
      return "Không thể tải ảnh này.";
  }
}

function formatFileSize(bytes: number) {
  if (bytes < 1024) {
    return `${bytes} B`;
  }

  return bytes < 1024 * 1024
    ? `${Math.round(bytes / 1024)} KB`
    : `${(bytes / 1024 ** 2).toFixed(1)} MB`;
}

function App() {
  const [preview, setPreview] = useState<ReturnRequest | null>(null);
  const [errors, setErrors] = useState<ReturnRequestErrors>({});
  const [photo, setPhoto] = useState<Photo | null>(null);
  const [photoError, setPhotoError] = useState<string | null>(null);

  function selectPhoto(file: File) {
    setPhoto({ file, url: URL.createObjectURL(file) });
    setPhotoError(null);
  }

  function removePhoto() {
    if (photo) URL.revokeObjectURL(photo.url);
    setPhoto(null);
    setPhotoError(null);
  }

  function clearError(field: keyof ReturnRequest) {
    setErrors((currentErrors) => {
      if (!currentErrors[field]) {
        return currentErrors;
      }

      const nextErrors = { ...currentErrors };
      delete nextErrors[field];
      return nextErrors;
    });
  }

  function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();

    const validation = returnRequestSchema.safeParse(
      Object.fromEntries(new FormData(event.currentTarget)),
    );

    if (!validation.success) {
      const fieldErrors = validation.error.flatten().fieldErrors;

      setErrors({
        orderNumber: fieldErrors.orderNumber?.[0],
        product: fieldErrors.product?.[0],
        reason: fieldErrors.reason?.[0],
      });
      setPreview(null);
      return;
    }

    setErrors({});
    setPreview(validation.data);
  }

  return (
    <main>
      <h1>Yêu cầu đổi trả hàng</h1>

      {preview && (
        <section aria-live="polite" aria-labelledby="preview-title">
          <h2 id="preview-title">Bản xem trước</h2>
          <dl>
            <dt>Mã đơn hàng</dt>
            <dd>{preview.orderNumber}</dd>
            <dt>Sản phẩm</dt>
            <dd>{preview.product}</dd>
            <dt>Lý do đổi trả</dt>
            <dd>
              {preview.reason.split(/\r?\n/).map((line, index, lines) => (
                <Fragment key={index}>
                  {line}
                  {index < lines.length - 1 && <br />}
                </Fragment>
              ))}
            </dd>
            <dt>Ảnh sản phẩm</dt>
            <dd>{photo ? photo.file.name : "Không đính kèm"}</dd>
          </dl>
        </section>
      )}

      <form onSubmit={handleSubmit}>
        <Stack gap="md">
          <TextInput
            name="orderNumber"
            label="Mã đơn hàng"
            placeholder="Nhập mã đơn hàng"
            withAsterisk
            error={errors.orderNumber}
            onChange={() => clearError("orderNumber")}
          />

          <TextInput
            name="product"
            label="Sản phẩm cần đổi/trả"
            placeholder="Nhập tên sản phẩm"
            withAsterisk
            error={errors.product}
            onChange={() => clearError("product")}
          />

          <Textarea
            name="reason"
            label="Lý do đổi trả"
            description="Mô tả tình trạng sản phẩm và lý do bạn muốn đổi/trả."
            placeholder="Nhập lý do đổi/trả"
            autosize
            minRows={4}
            withAsterisk
            error={errors.reason}
            onChange={() => clearError("reason")}
          />

          <Input.Wrapper
            label="Ảnh sản phẩm"
            description="Ảnh chụp tình trạng sản phẩm giúp xử lý yêu cầu nhanh hơn."
            error={photoError}
          >
            <Box mt="xs">
              {photo ? (
                <Paper withBorder p="xs">
                  <Group gap="sm" wrap="nowrap">
                    <Image
                      src={photo.url}
                      alt={photo.file.name}
                      w={160}
                      h={120}
                      fit="cover"
                      radius="sm"
                    />
                    <Stack gap={2} flex={1} miw={0}>
                      <Text size="sm" lineClamp={1}>
                        {photo.file.name}
                      </Text>
                      <Text size="xs">{formatFileSize(photo.file.size)}</Text>
                    </Stack>
                    <ActionIcon variant="default" aria-label="Xoá ảnh" onClick={removePhoto}>
                      <Trash size={16} />
                    </ActionIcon>
                  </Group>
                </Paper>
              ) : (
                <Dropzone
                  name="photo"
                  accept={IMAGE_MIME_TYPE}
                  maxFiles={1}
                  maxSize={MAX_IMAGE_SIZE}
                  mih={140}
                  className={photoError ? classes.invalid : undefined}
                  onDrop={([file]) => selectPhoto(file)}
                  onReject={(rejections) => setPhotoError(rejectionMessage(rejections))}
                >
                  <Stack align="center" gap={4} justify="center" mih={140}>
                    <Upload size={32} />
                    <Text size="sm">Kéo ảnh vào đây hoặc bấm để chọn</Text>
                    <Text size="xs">Một ảnh PNG hoặc JPEG, tối đa 5 MB</Text>
                  </Stack>
                </Dropzone>
              )}
            </Box>
          </Input.Wrapper>

          <Button type="submit">Xem bản xem trước</Button>
        </Stack>
      </form>
    </main>
  );
}

export default App;
