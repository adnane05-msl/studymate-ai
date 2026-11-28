import { Plus, MessageSquare, Trash2, Edit2, Check } from 'lucide-react';
import { useState } from 'react';
import { Button } from '../common/Button.jsx';

export function ChatHistory({
  conversations = [],
  activeId,
  onSelect,
  onCreateNew,
  onRename,
  onDelete,
}) {
  const [editingId, setEditingId] = useState(null);
  const [draftTitle, setDraftTitle] = useState('');

  const startEdit = (conv) => {
    setEditingId(conv.id);
    setDraftTitle(conv.title);
  };

  const commitEdit = (id) => {
    if (draftTitle.trim()) {
      onRename?.(id, draftTitle.trim());
    }
    setEditingId(null);
  };

  return (
    <div className="flex flex-col h-full bg-white border border-[#E2E8F0] rounded-2xl overflow-hidden">
      <div className="p-3 border-b border-[#E2E8F0]">
        <Button onClick={onCreateNew} className="w-full" size="sm">
          <Plus className="w-4 h-4" /> New Chat
        </Button>
      </div>

      <div className="flex-1 overflow-y-auto p-2 space-y-1">
        {conversations.length === 0 ? (
          <p className="text-xs text-[#64748B] text-center py-6 px-3">
            No conversations yet. Start asking questions!
          </p>
        ) : (
          conversations.map((conv) => {
            const isActive = conv.id === activeId;
            return (
              <div
                key={conv.id}
                className={`group flex items-center gap-2 px-2.5 py-2 rounded-xl text-sm cursor-pointer transition-colors ${
                  isActive
                    ? 'bg-[#EDE9FE] text-[#6D28D9] font-medium'
                    : 'text-[#1E293B] hover:bg-[#F8FAFC]'
                }`}
                onClick={() => onSelect?.(conv)}
              >
                <MessageSquare className="w-4 h-4 shrink-0 opacity-70" />
                {editingId === conv.id ? (
                  <input
                    value={draftTitle}
                    onChange={(e) => setDraftTitle(e.target.value)}
                    onClick={(e) => e.stopPropagation()}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') commitEdit(conv.id);
                    }}
                    className="flex-1 min-w-0 text-xs bg-white border border-[#A78BFA] rounded px-1.5 py-0.5"
                    autoFocus
                  />
                ) : (
                  <span className="flex-1 truncate text-xs">{conv.title}</span>
                )}

                <div
                  className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity"
                  onClick={(e) => e.stopPropagation()}
                >
                  {editingId === conv.id ? (
                    <button
                      type="button"
                      onClick={() => commitEdit(conv.id)}
                      className="p-1 rounded hover:bg-white text-[#10B981]"
                    >
                      <Check className="w-3.5 h-3.5" />
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => startEdit(conv)}
                      className="p-1 rounded hover:bg-white text-[#64748B]"
                      title="Rename chat"
                    >
                      <Edit2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => onDelete?.(conv.id)}
                    className="p-1 rounded hover:bg-white text-[#64748B] hover:text-[#EF4444]"
                    title="Delete chat"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
