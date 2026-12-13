import { useRef, useState } from "react";
import { UseFormReturn } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { RichTextEditor } from "@/components/ui/rich-text-editor";
import { FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { useToast } from "@/hooks/use-toast";
import { ChevronDown, ChevronUp, Info, Languages, Loader2, Trash2, Upload, ArrowUp, ArrowDown, RectangleHorizontal, RectangleVertical } from "lucide-react";

interface AboutUsSettingsCardProps {
  form: UseFormReturn<any>;
  currentLanguage: string;
  isRTL: boolean;
  adminT: (key: string) => string;
  visible: boolean;
}

export function AboutUsSettingsCard({
  form,
  currentLanguage,
  isRTL,
  adminT,
  visible,
}: AboutUsSettingsCardProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [uploading, setUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { toast } = useToast();

  const photos: string[] = Array.isArray(form.watch("aboutUsPhotos"))
    ? form.watch("aboutUsPhotos")
    : [];

  const handleFilesSelected = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.target.files || []);
    if (files.length === 0) return;

    setUploading(true);
    const uploadedUrls: string[] = [];

    try {
      for (const file of files) {
        if (!file.type.startsWith("image/")) continue;
        if (file.size > 5 * 1024 * 1024) {
          toast({
            title: adminT("storeSettings.aboutUsPhotoTooLarge"),
            variant: "destructive",
          });
          continue;
        }
        const formData = new FormData();
        formData.append("image", file);
        const res = await fetch("/api/upload", {
          method: "POST",
          body: formData,
          credentials: "include",
        });
        if (!res.ok) throw new Error("Upload failed");
        const result = await res.json();
        if (result?.imageUrl) {
          uploadedUrls.push(result.imageUrl);
        }
      }

      if (uploadedUrls.length > 0) {
        form.setValue("aboutUsPhotos", [...photos, ...uploadedUrls], { shouldDirty: true });
        toast({
          title: adminT("storeSettings.aboutUsPhotoUploaded"),
        });
      }
    } catch (error) {
      console.error("About Us photo upload error:", error);
      toast({
        title: adminT("storeSettings.aboutUsPhotoUploadError"),
        variant: "destructive",
      });
    } finally {
      setUploading(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    }
  };

  const movePhoto = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= photos.length) return;
    const next = [...photos];
    const [moved] = next.splice(index, 1);
    next.splice(target, 0, moved);
    form.setValue("aboutUsPhotos", next, { shouldDirty: true });
  };

  const removePhoto = (index: number) => {
    const next = photos.filter((_, idx) => idx !== index);
    form.setValue("aboutUsPhotos", next, { shouldDirty: true });
  };

  return (
    <Collapsible
      open={isOpen}
      onOpenChange={setIsOpen}
      className={`space-y-5 rounded-2xl border border-gray-200/80 border-s-4 border-s-amber-400/80 bg-white p-5 sm:p-6 shadow-[0_1px_3px_rgba(0,0,0,0.03)] ${
        !visible ? "hidden" : ""
      }`}
    >
      <CollapsibleTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          className="flex items-center justify-between w-full p-0 h-auto hover:bg-transparent"
        >
          <div className="flex items-center gap-2 pb-2 border-b border-gray-200 w-full" dir={isRTL ? "rtl" : "ltr"}>
            <Info className="h-5 w-5 text-amber-600 shrink-0" />
            <h3 className={`text-lg font-semibold flex-1 ${isRTL ? "text-right" : "text-left"}`}>
              {adminT("storeSettings.aboutUsSection")}
            </h3>
            {isOpen ? (
              <ChevronUp className="h-5 w-5 text-gray-500 shrink-0" />
            ) : (
              <ChevronDown className="h-5 w-5 text-gray-500 shrink-0" />
            )}
          </div>
        </Button>
      </CollapsibleTrigger>

      <CollapsibleContent className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2 p-3 bg-blue-50 rounded-lg">
          <div className="flex items-center gap-2">
            <Languages className="h-4 w-4 text-blue-600 shrink-0" />
            <span className="text-sm text-blue-700">
              {adminT("storeSettings.editingLanguage")}: <strong>{currentLanguage.toUpperCase()}</strong>
            </span>
          </div>
          <span className="text-xs text-blue-600/90">
            {adminT("storeSettings.aboutUsVisibilityHint")}
          </span>
        </div>

        <FormField
          control={form.control}
          name="aboutTitle"
          render={({ field }) => (
            <FormItem>
              <FormLabel className="text-sm">{adminT("storeSettings.aboutTitle")}</FormLabel>
              <FormControl>
                <Input
                  placeholder={adminT("storeSettings.aboutTitlePlaceholder")}
                  {...field}
                  value={field.value || ""}
                  className="text-sm"
                />
              </FormControl>
              <FormMessage className="text-xs" />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="aboutText"
          render={({ field }) => (
            <FormItem>
              <FormLabel className="text-sm">{adminT("storeSettings.aboutText")}</FormLabel>
              <FormControl>
                <RichTextEditor
                  value={field.value || ""}
                  onChange={field.onChange}
                  placeholder={adminT("storeSettings.aboutTextPlaceholder")}
                  isRTL={isRTL}
                  adminT={adminT}
                />
              </FormControl>
              <FormMessage className="text-xs" />
            </FormItem>
          )}
        />

        {/* Display options: wave background toggle & photo orientation */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 rounded-xl border border-gray-200 bg-gray-50/70 p-4">
          <FormField
            control={form.control}
            name="aboutUsWaveBg"
            render={({ field }) => (
              <FormItem className="flex items-center justify-between gap-3 space-y-0">
                <div className="space-y-0.5">
                  <FormLabel className="text-sm font-medium text-gray-900">
                    {adminT("storeSettings.aboutUsWaveBg")}
                  </FormLabel>
                  <p className="text-xs text-gray-500">
                    {adminT("storeSettings.aboutUsWaveBgHint")}
                  </p>
                </div>
                <FormControl>
                  <Switch
                    checked={field.value !== false}
                    onCheckedChange={(checked) => field.onChange(checked)}
                  />
                </FormControl>
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="aboutUsPhotoOrientation"
            render={({ field }) => {
              const current = field.value === "vertical" ? "vertical" : "horizontal";
              return (
                <FormItem className="space-y-1.5">
                  <FormLabel className="text-sm font-medium text-gray-900">
                    {adminT("storeSettings.aboutUsPhotoOrientation")}
                  </FormLabel>
                  <FormControl>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => field.onChange("horizontal")}
                        className={`flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border text-xs font-medium transition-colors ${
                          current === "horizontal"
                            ? "border-primary bg-primary/10 text-primary"
                            : "border-gray-200 bg-white text-gray-600 hover:bg-gray-50"
                        }`}
                      >
                        <RectangleHorizontal className="h-4 w-4 shrink-0" />
                        <span>{adminT("storeSettings.aboutUsPhotoHorizontal")}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => field.onChange("vertical")}
                        className={`flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border text-xs font-medium transition-colors ${
                          current === "vertical"
                            ? "border-primary bg-primary/10 text-primary"
                            : "border-gray-200 bg-white text-gray-600 hover:bg-gray-50"
                        }`}
                      >
                        <RectangleVertical className="h-4 w-4 shrink-0" />
                        <span>{adminT("storeSettings.aboutUsPhotoVertical")}</span>
                      </button>
                    </div>
                  </FormControl>
                </FormItem>
              );
            }}
          />
        </div>

        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-sm font-medium text-gray-900">{adminT("storeSettings.aboutUsPhotos")}</p>
              <p className="text-xs text-gray-500">{adminT("storeSettings.aboutUsPhotosHint")}</p>
            </div>
            <div>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                multiple
                onChange={handleFilesSelected}
                className="hidden"
                disabled={uploading}
              />
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => fileInputRef.current?.click()}
                disabled={uploading}
                className="gap-2"
              >
                {uploading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
                <span>{adminT("storeSettings.aboutUsAddPhotos")}</span>
              </Button>
            </div>
          </div>

          {photos.length > 0 && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {photos.map((url, idx) => (
                <div
                  key={`${url}-${idx}`}
                  className="flex items-center gap-3 p-2.5 rounded-xl border border-gray-200 bg-gray-50/60"
                >
                  <img
                    src={url}
                    alt={`${idx + 1}`}
                    className="w-16 h-16 rounded-lg object-cover bg-gray-200 shrink-0"
                  />
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-medium text-gray-700 truncate">
                      #{idx + 1}
                    </p>
                    <div className="flex items-center gap-1 mt-1.5">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={idx === 0}
                        onClick={() => movePhoto(idx, -1)}
                        className="h-7 w-7 p-0"
                        aria-label={adminT("themes.moveBlockUp")}
                      >
                        <ArrowUp className="h-3.5 w-3.5" />
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={idx === photos.length - 1}
                        onClick={() => movePhoto(idx, 1)}
                        className="h-7 w-7 p-0"
                        aria-label={adminT("themes.moveBlockDown")}
                      >
                        <ArrowDown className="h-3.5 w-3.5" />
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => removePhoto(idx)}
                        className="h-7 w-7 p-0 text-red-500 hover:text-red-600 hover:bg-red-50 ms-auto"
                        aria-label={adminT("actions.delete")}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </CollapsibleContent>
    </Collapsible>
  );
}
