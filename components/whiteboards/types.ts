export type BoardNode = { id: number; x: number; y: number; w: number; h: number; text: string; color: string; kind: 'note' | 'shape' | 'card' }
export type Scene = { nodes: BoardNode[]; edges: [number, number][] }
export type Board = { id: string; title: string; company: string; template: string; scene: Scene; favorite: boolean; archived: boolean; author_id: string | null; updated_at: string }
export const BOARD_COLUMNS = 'id, title, company, template, scene, favorite, archived, author_id, updated_at'
