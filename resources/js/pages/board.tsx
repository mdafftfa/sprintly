import { usePage } from '@inertiajs/react';

import { BoardScreen } from '@/components/board/board-screen';

export default function BoardPage() {
    const { boardId } = usePage<{ boardId: string }>().props;

    return <BoardScreen boardId={boardId} />;
}
