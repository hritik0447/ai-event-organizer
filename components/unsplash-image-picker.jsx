"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import { Search, Loader2 } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";

export default function UnsplashImagePicker({ isOpen, onClose, onSelect }) {
  const [query, setQuery] = useState("event");
  const [images, setImages] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const searchImages = async (searchQuery) => {
    const q = searchQuery.trim();
    if (!q) return;
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams({
        query: q,
        per_page: "18",
        orientation: "landscape",
        client_id: process.env.NEXT_PUBLIC_UNSPLASH_ACCESS_KEY || "",
      });
      const response = await fetch(
        `https://api.unsplash.com/search/photos?${params}`
      );
      if (!response.ok) {
        throw new Error(
          response.status === 403
            ? "Image search limit reached, try again later"
            : "Image search failed"
        );
      }
      const data = await response.json();
      setImages(data.results || []);
    } catch (err) {
      console.error("Error fetching images:", err);
      setError(err.message || "Image search failed");
      setImages([]);
    } finally {
      setLoading(false);
    }
  };

  // Show some results immediately instead of an empty dialog
  useEffect(() => {
    if (isOpen) searchImages(query);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen]);

  const handleSearch = (e) => {
    e.preventDefault();
    searchImages(query);
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-4xl max-h-[80vh] overflow-hidden flex flex-col">
        <DialogHeader>
          <DialogTitle>Choose Cover Image</DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSearch} className="flex gap-2">
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search for images..."
            className="flex-1"
          />
          <Button type="submit" disabled={loading}>
            {loading ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Search className="w-4 h-4" />
            )}
          </Button>
        </form>

        <div className="overflow-y-auto flex-1 -mx-6 px-6">
          {loading ? (
            <div className="flex items-center justify-center h-64">
              <Loader2 className="w-8 h-8 animate-spin text-purple-500" />
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 py-4">
              {images.map((image) => (
                <button
                  key={image.id}
                  type="button"
                  title={`Photo by ${image.user?.name || "Unsplash"}`}
                  onClick={() => onSelect(image.urls.regular)}
                  className="relative aspect-video overflow-hidden rounded-lg border-2 border-transparent hover:border-purple-500 transition-all"
                >
                  <Image
                    src={image.urls.small}
                    alt={image.description || "Unsplash image"}
                    className="w-full h-full object-cover"
                    width={400}
                    height={300}
                  />
                </button>
              ))}
            </div>
          )}

          {!loading && images.length === 0 && (
            <div className="text-center text-muted-foreground py-12">
              {error || "No images found. Try another search."}
            </div>
          )}
        </div>

        <p className="text-xs text-muted-foreground">
          Photos from{" "}
          <a
            href="https://unsplash.com"
            target="_blank"
            rel="noopener noreferrer"
            className="underline"
          >
            Unsplash
          </a>
        </p>
      </DialogContent>
    </Dialog>
  );
}
