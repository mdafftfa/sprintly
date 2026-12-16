import { DndContext } from "@dnd-kit/core";
import { SortableContext } from "@dnd-kit/sortable";
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { CardItem } from "@/components/board/card-item";
import type { Card } from "@/types";

function renderCard(card: Card) {
  return render(
    <DndContext>
      <SortableContext items={[card.id]}>
        <CardItem card={card} onClick={() => undefined} dragDisabled />
      </SortableContext>
    </DndContext>,
  );
}

const baseCard: Card = {
  id: "card-1",
  statusId: "status-1",
  title: "Card uji",
  priority: "normal",
  createdBy: {
    id: "user-1",
    name: "Member",
    email: "member@example.com",
  },
  creatorRole: "member",
  assignees: [
    {
      cardId: "card-1",
      userId: "user-2",
      user: { id: "user-2", name: "Admin", email: "admin@example.com" },
    },
  ],
};

describe("CardItem", () => {
  it("menampilkan avatar dan nama pembuat beserta perannya", () => {
    renderCard(baseCard);

    expect(screen.getByText("Card uji")).toBeInTheDocument();
    expect(
      screen.getByTitle("Dibuat oleh Member (Member)"),
    ).toBeInTheDocument();
    expect(screen.getByText("Member")).toBeInTheDocument();
  });

  it("menampilkan avatar pengerja card", () => {
    renderCard(baseCard);

    expect(screen.getByTitle("Dikerjakan oleh Admin")).toBeInTheDocument();
  });

  it("menampilkan badge Gitea untuk card hasil issue Gitea", () => {
    renderCard({ ...baseCard, source: "gitea", createdBy: null });

    expect(
      screen.getByTitle("Dibuat otomatis dari issue Gitea"),
    ).toBeInTheDocument();
    expect(screen.queryByTitle(/Dibuat oleh/)).not.toBeInTheDocument();
  });
});
