import { useEffect, useRef, useState } from 'react';
import { Image as ImageIcon, Upload } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Field, Input, Select, Textarea } from '@/components/ui/input';
import { Modal } from '@/components/ui/modal';
import { Switch } from '@/components/ui/switch';
import { api } from '@/lib/api';
import { toast } from '@/store/toast';
import type { MenuCategory, MenuItem } from '@/types';

/** Create/edit form for a menu item. Price is entered in rupees and stored in paise. */
export function MenuItemFormModal({
  open,
  onClose,
  categories,
  item,
  defaultCategoryId,
  onSaved,
}: {
  open: boolean;
  onClose: () => void;
  categories: MenuCategory[];
  item: MenuItem | null;
  defaultCategoryId?: string;
  onSaved: () => void;
}) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [name, setName] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [description, setDescription] = useState('');
  const [price, setPrice] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [isAvailable, setIsAvailable] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setName(item?.name ?? '');
    setCategoryId(item?.categoryId ?? defaultCategoryId ?? categories[0]?.id ?? '');
    setDescription(item?.description ?? '');
    setPrice(item ? String(item.price / 100) : '');
    setImageUrl(item?.imageUrl ?? '');
    setIsAvailable(item?.isAvailable ?? true);
    // Intentionally keyed on the open state + item so live updates never clobber the form.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, item]);

  const handleFile = async (file: File) => {
    setUploading(true);
    try {
      const { url } = await api.upload(file);
      setImageUrl(url);
      toast.success('Image uploaded');
    } catch (err) {
      toast.error('Upload failed', (err as Error).message);
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const priceRupees = Number(price);
    if (!name.trim()) {
      toast.error('Name required', 'Enter an item name.');
      return;
    }
    if (!categoryId) {
      toast.error('Category required', 'Choose a category for this item.');
      return;
    }
    if (!Number.isFinite(priceRupees) || priceRupees < 0) {
      toast.error('Invalid price', 'Enter a valid price in rupees.');
      return;
    }

    const payload = {
      categoryId,
      name: name.trim(),
      description: description.trim() || undefined,
      price: Math.round(priceRupees * 100),
      imageUrl: imageUrl.trim() || undefined,
      isAvailable,
    };

    setSaving(true);
    try {
      if (item) {
        await api.patch(`/cashier/menu/items/${item.id}`, payload, true);
        toast.success('Item updated', payload.name);
      } else {
        await api.post('/cashier/menu/items', payload, true);
        toast.success('Item added', payload.name);
      }
      onSaved();
      onClose();
    } catch (err) {
      toast.error('Could not save item', (err as Error).message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="md"
      title={item ? `Edit ${item.name}` : 'Add menu item'}
      description="Set the details, price and availability of this dish."
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button type="submit" form="menu-item-form" loading={saving}>
            {item ? 'Save changes' : 'Add item'}
          </Button>
        </>
      }
    >
      <form id="menu-item-form" onSubmit={handleSubmit} className="space-y-4">
        <Field label="Name">
          <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Paneer Tikka" required />
        </Field>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Category">
            <Select value={categoryId} onChange={(e) => setCategoryId(e.target.value)} required>
              <option value="" disabled>
                Select category
              </option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Price" hint="Entered in rupees (₹).">
            <Input
              type="number"
              min={0}
              step="0.01"
              value={price}
              onChange={(e) => setPrice(e.target.value)}
              placeholder="0.00"
              required
            />
          </Field>
        </div>

        <Field label="Description">
          <Textarea
            rows={2}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Optional short description"
          />
        </Field>

        <Field label="Image">
          <div className="flex items-start gap-3">
            <div className="flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-border bg-muted">
              {imageUrl ? (
                <img src={imageUrl} alt="Preview" className="h-full w-full object-cover" />
              ) : (
                <ImageIcon className="h-6 w-6 text-muted-foreground" />
              )}
            </div>
            <div className="flex-1 space-y-2">
              <input
                ref={fileRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) void handleFile(file);
                }}
              />
              <Button
                type="button"
                variant="outline"
                size="sm"
                loading={uploading}
                onClick={() => fileRef.current?.click()}
              >
                <Upload className="h-4 w-4" />
                Upload image
              </Button>
              <Input
                value={imageUrl}
                onChange={(e) => setImageUrl(e.target.value)}
                placeholder="…or paste an image URL"
              />
            </div>
          </div>
        </Field>

        <div className="flex items-center justify-between rounded-xl border border-border px-3 py-2.5">
          <div>
            <p className="text-sm font-semibold">Available</p>
            <p className="text-xs text-muted-foreground">Unavailable items are hidden from guests.</p>
          </div>
          <Switch checked={isAvailable} onCheckedChange={setIsAvailable} label="Available" />
        </div>
      </form>
    </Modal>
  );
}
