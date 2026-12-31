import { modals } from "@mantine/modals";

import { ArticleView } from "./ArticleView";

export function openArticle(articleId: string): void {
  modals.open({
    title: `Bài hướng dẫn ${articleId}`,
    size: "lg",
    children: <ArticleView articleId={articleId} />,
  });
}
