import { queryOptions } from "@tanstack/react-query";

import { api } from "@/lib/apiClient";
import type {
  AssignmentGroup,
  BusinessUnit,
  Category,
  KnowledgeArticle,
  Requester,
  TechnicianWithLoad,
} from "@/types/common";

/** Lists that several features use to fill selects and labels. */
export const referenceQueries = {
  me: () =>
    queryOptions({
      queryKey: ["me"],
      queryFn: ({ signal }) => api.get<TechnicianWithLoad>("me", {}, signal),
    }),
  requesters: () =>
    queryOptions({
      queryKey: ["users"],
      queryFn: ({ signal }) => api.get<Requester[]>("users", {}, signal),
    }),
  technicians: () =>
    queryOptions({
      queryKey: ["technicians"],
      queryFn: ({ signal }) => api.get<TechnicianWithLoad[]>("technicians", {}, signal),
    }),
  groups: () =>
    queryOptions({
      queryKey: ["groups"],
      queryFn: ({ signal }) => api.get<AssignmentGroup[]>("groups", {}, signal),
    }),
  businessUnits: () =>
    queryOptions({
      queryKey: ["business-units"],
      queryFn: ({ signal }) => api.get<BusinessUnit[]>("business-units", {}, signal),
    }),
  categories: () =>
    queryOptions({
      queryKey: ["categories"],
      queryFn: ({ signal }) => api.get<Category[]>("categories", {}, signal),
    }),
  article: (id: string) =>
    queryOptions({
      queryKey: ["knowledge-base", id],
      queryFn: ({ signal }) => api.get<KnowledgeArticle>(`knowledge-base/${id}`, {}, signal),
    }),
};

export function toOptions(items: { id: string; name: string }[] | undefined) {
  return (items ?? []).map(({ id, name }) => ({ value: id, label: name }));
}
