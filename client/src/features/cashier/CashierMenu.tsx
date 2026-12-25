import { useCallback, useEffect, useState } from 'react';
import {
  Image as ImageIcon,
  Inbox,
  Pencil,
  Plus,
  RefreshCw,
  Trash2,
  UtensilsCrossed,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { EmptyState, ErrorState } from '@/components/ui/empty-state';
import { Field, Input } from '@/components/ui/input';
import { Modal } from '@/components/ui/modal';
import { Skeleton } from '@/components/ui/spinner';
import { Switch } from '@/components/ui/switch';
import { api } from '@/lib/api';
import { useSocketEvent } from '@/lib/socket';
import { cn, formatMoney } from '@/lib/utils';
import { toast } from '@/store/toast';
import type { MenuCategory, MenuItem } from '@/types';
import { ConfirmModal } from './ConfirmModal';
import { MenuItemFormModal } from './MenuItemFormModal';

interface ConfirmState {
  title: string;
  description: string;
  confirmLabel: string;
  tone: 'destructive' | 'success' | 'default';
  onConfirm: () => Promise<void>;
}

/** Create/edit form for a menu category (kept local — only used by this view). */
function CategoryFormModal({
  open,
  onClose,
  category,
  onSaved,
}: {
  open: boolean;
  onClose: () => void;
  category: MenuCategory | null;
  onSaved: () => void;
}) {
  const [name, setName] = useState('');
  const [sortOrder, setSortOrder] = useState('0');
  const [isActive, setIsActive] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setName(category?.name ?? '');
    setSortOrder(category ? String(category.sortOrder) : '0');
    setIsActive(category?.isActive ?? true);
  }, [open, category]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      toast.error('Name required', 'Enter a category name.');
      return;
    }
    setSaving(true);
    const payload = { name: name.trim(), sortOrder: Number(sortOrder) || 0 };
    try {
      if (category) {
        await api.patch(`/cashier/categories/${category.id}`, { ...payload, isActive }, true);
        toast.success('Category updated', payload.name);
      } else {
        await api.post('/cashier/categories', payload, true);
        toast.success('Category added', payload.name);
      }
      onSaved();
      onClose();
    } catch (err) {
      toast.error('Could not save category', (err as Error).message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="sm"
      title={category ? `Edit ${category.name}` : 'Add category'}
      description="Categories group menu items on the guest ordering screen."
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button type="submit" form="category-form" loading={saving}>
            {category ? 'Save changes' : 'Add category'}
          </Button>
        </>
      }
    >
      <form id="category-form" onSubmit={submit} className="space-y-4">
        <Field label="Name">
          <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Starters" required />
        </Field>
        <Field label="Sort order" hint="Lower numbers appear first.">
          <Input type="number" value={sortOrder} onChange={(e) => setSortOrder(e.target.value)} />
        </Field>
        {category && (
          <div className="flex items-center justify-between rounded-xl border border-border px-3 py-2.5">
            <span className="text-sm font-semibold">Active</span>
            <Switch checked={isActive} onCheckedChange={setIsActive} label="Active" />
          </div>
        )}
      </form>
    </Modal>
  );
}

export function CashierMenu() {
  const [categories, setCategories] = useState<MenuCategory[]>([]);
  const [items, setItems] = useState<MenuItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const [categoryOpen, setCategoryOpen] = useState(false);
  const [categoryEditing, setCategoryEditing] = useState<MenuCategory | null>(null);
  const [itemOpen, setItemOpen] = useState(false);
  const [itemEditing, setItemEditing] = useState<MenuItem | null>(null);
  const [confirmState, setConfirmState] = useState<ConfirmState | null>(null);
  const [confirmLoading, setConfirmLoading] = useState(false);

  const load = useCallback(async () => {
    setError(null);
    try {
      const data = await api.get<{ categories: MenuCategory[]; items: MenuItem[] }>('/cashier/menu', true);
      setCategories(data.categories);
      setItems(data.items);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  useSocketEvent('menu:updated', load);

  // Keep a valid category selected as data changes.
  useEffect(() => {
    if (categories.length === 0) {
      setSelectedId(null);
      return;
    }
    if (!selectedId || !categories.some((c) => c.id === selectedId)) {
      setSelectedId(categories[0].id);
    }
  }, [categories, selectedId]);

  const visibleItems = items.filter((i) => i.categoryId === selectedId);
  const countFor = (id: string) => items.filter((i) => i.categoryId === id).length;
  const selectedCategory = categories.find((c) => c.id === selectedId) ?? null;

  const toggleAvailability = async (item: MenuItem, isAvailable: boolean) => {
    const previous = item.isAvailable;
    setItems((prev) => prev.map((i) => (i.id === item.id ? { ...i, isAvailable } : i)));
    try {
      await api.patch(`/cashier/menu/items/${item.id}/availability`, { isAvailable }, true);
      toast.success(isAvailable ? 'Item available' : 'Item unavailable', item.name);
    } catch (err) {
      setItems((prev) => prev.map((i) => (i.id === item.id ? { ...i, isAvailable: previous } : i)));
      toast.error('Could not update availability', (err as Error).message);
    }
  };

  const deleteItem = (item: MenuItem) => {
    setConfirmState({
      title: `Delete ${item.name}?`,
      description: 'This removes the item from the menu permanently.',
      confirmLabel: 'Delete',
      tone: 'destructive',
      onConfirm: async () => {
        await api.del(`/cashier/menu/items/${item.id}`, true);
        toast.success('Item deleted', item.name);
        await load();
      },
    });
  };

  const deleteCategory = (category: MenuCategory) => {
    setConfirmState({
      title: `Delete ${category.name}?`,
      description: 'Categories can only be deleted when they have no items.',
      confirmLabel: 'Delete',
      tone: 'destructive',
      onConfirm: async () => {
        await api.del(`/cashier/categories/${category.id}`, true);
        toast.success('Category deleted', category.name);
        await load();
      },
    });
  };

  const runConfirm = async () => {
    if (!confirmState) return;
    setConfirmLoading(true);
    try {
      await confirmState.onConfirm();
    } catch (err) {
      toast.error('Action failed', (err as Error).message);
    } finally {
      setConfirmLoading(false);
      setConfirmState(null);
    }
  };

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div className="space-y-1">
          <h1 className="font-display text-2xl font-extrabold tracking-tight">Menu</h1>
          <p className="text-sm text-muted-foreground">
            Organise categories and manage dishes, prices and availability.
          </p>
        </div>
        <Button variant="outline" size="sm" onClick={load}>
          <RefreshCw className="h-4 w-4" />
          Refresh
        </Button>
      </header>

      {error ? (
        <ErrorState message={error} onRetry={load} />
      ) : loading ? (
        <div className="grid gap-6 lg:grid-cols-[280px_1fr]">
          <Skeleton className="h-72 rounded-xl" />
          <Skeleton className="h-72 rounded-xl" />
        </div>
      ) : (
        <div className="grid gap-6 lg:grid-cols-[280px_1fr]">
          {/* Categories */}
          <aside className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-sm font-bold uppercase tracking-wide text-muted-foreground">
                Categories
              </h2>
              <Button
                variant="ghost"
                size="icon-sm"
                aria-label="Add category"
                onClick={() => {
                  setCategoryEditing(null);
                  setCategoryOpen(true);
                }}
              >
                <Plus className="h-4 w-4" />
              </Button>
            </div>

            {categories.length === 0 ? (
              <p className="rounded-xl border border-dashed border-border px-4 py-6 text-center text-sm text-muted-foreground">
                No categories yet.
              </p>
            ) : (
              <ul className="space-y-1.5">
                {categories.map((c) => {
                  const active = c.id === selectedId;
                  return (
                    <li
                      key={c.id}
                      className={cn(
                        'flex items-center gap-1 rounded-xl border px-1.5 py-1.5 transition',
                        active ? 'border-primary bg-primary/10' : 'border-border bg-card',
                      )}
                    >
                      <button
                        type="button"
                        onClick={() => setSelectedId(c.id)}
                        className="flex min-w-0 flex-1 items-center justify-between gap-2 px-2 py-1 text-left"
                      >
                        <span
                          className={cn(
                            'flex min-w-0 items-center gap-2 text-sm font-semibold',
                            active ? 'text-primary' : 'text-foreground',
                          )}
                        >
                          <span className="truncate">{c.name}</span>
                          {!c.isActive && <Badge variant="secondary">Hidden</Badge>}
                        </span>
                        <span className="text-xs text-muted-foreground">{countFor(c.id)}</span>
                      </button>
                      <button
                        type="button"
                        aria-label={`Edit ${c.name}`}
                        onClick={() => {
                          setCategoryEditing(c);
                          setCategoryOpen(true);
                        }}
                        className="rounded-lg p-1.5 text-muted-foreground transition hover:bg-muted hover:text-foreground"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        aria-label={`Delete ${c.name}`}
                        onClick={() => deleteCategory(c)}
                        className="rounded-lg p-1.5 text-muted-foreground transition hover:bg-destructive/10 hover:text-destructive"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </aside>

          {/* Items */}
          <section className="space-y-4">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-lg font-bold tracking-tight">
                  {selectedCategory ? selectedCategory.name : 'Items'}
                </h2>
                <p className="text-sm text-muted-foreground">
                  {visibleItems.length} item{visibleItems.length === 1 ? '' : 's'}
                </p>
              </div>
              <Button
                onClick={() => {
                  setItemEditing(null);
                  setItemOpen(true);
                }}
                disabled={categories.length === 0}
              >
                <Plus className="h-4 w-4" />
                Add item
              </Button>
            </div>

            {visibleItems.length === 0 ? (
              <EmptyState
                icon={<UtensilsCrossed className="h-6 w-6" />}
                title="No items here"
                description={
                  categories.length === 0
                    ? 'Create a category first, then add dishes to it.'
                    : 'Add your first dish to this category.'
                }
                action={
                  categories.length > 0 ? (
                    <Button
                      onClick={() => {
                        setItemEditing(null);
                        setItemOpen(true);
                      }}
                    >
                      <Plus className="h-4 w-4" />
                      Add item
                    </Button>
                  ) : undefined
                }
              />
            ) : (
              <ul className="space-y-3">
                {visibleItems.map((item) => (
                  <li key={item.id}>
                    <Card>
                      <CardContent className="flex items-center gap-4 p-4">
                        <div className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-border bg-muted">
                          {item.imageUrl ? (
                            <img src={item.imageUrl} alt={item.name} className="h-full w-full object-cover" />
                          ) : (
                            <ImageIcon className="h-5 w-5 text-muted-foreground" />
                          )}
                        </div>

                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-bold">{item.name}</p>
                          {item.description && (
                            <p className="truncate text-xs text-muted-foreground">{item.description}</p>
                          )}
                          <p className="mt-0.5 text-sm font-semibold text-primary">
                            {formatMoney(item.price)}
                          </p>
                        </div>

                        <div className="flex items-center gap-3">
                          <div className="flex flex-col items-center gap-1">
                            <Switch
                              checked={item.isAvailable}
                              onCheckedChange={(v) => void toggleAvailability(item, v)}
                              label={`Availability of ${item.name}`}
                            />
                            <span className="text-[10px] font-semibold uppercase text-muted-foreground">
                              {item.isAvailable ? 'Available' : 'Hidden'}
                            </span>
                          </div>
                          <button
                            type="button"
                            aria-label={`Edit ${item.name}`}
                            onClick={() => {
                              setItemEditing(item);
                              setItemOpen(true);
                            }}
                            className="rounded-lg border border-border p-2 text-muted-foreground transition hover:bg-muted hover:text-foreground"
                          >
                            <Pencil className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            aria-label={`Delete ${item.name}`}
                            onClick={() => deleteItem(item)}
                            className="rounded-lg border border-border p-2 text-muted-foreground transition hover:bg-destructive/10 hover:text-destructive"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </CardContent>
                    </Card>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      )}

      <CategoryFormModal
        open={categoryOpen}
        onClose={() => setCategoryOpen(false)}
        category={categoryEditing}
        onSaved={load}
      />

      <MenuItemFormModal
        open={itemOpen}
        onClose={() => setItemOpen(false)}
        categories={categories}
        item={itemEditing}
        defaultCategoryId={selectedId ?? undefined}
        onSaved={load}
      />

      <ConfirmModal
        open={!!confirmState}
        onClose={() => setConfirmState(null)}
        title={confirmState?.title ?? ''}
        description={confirmState?.description}
        confirmLabel={confirmState?.confirmLabel}
        tone={confirmState?.tone}
        onConfirm={runConfirm}
        loading={confirmLoading}
      >
        <p className="text-sm text-muted-foreground">
          <Inbox className="mr-1 inline h-4 w-4 align-text-bottom" />
          This action cannot be undone.
        </p>
      </ConfirmModal>
    </div>
  );
}
