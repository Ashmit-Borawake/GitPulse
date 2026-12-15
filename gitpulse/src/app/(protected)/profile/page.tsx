"use client";

import React from "react";
import Link from "next/link";
import axios from "axios";
import { toast } from "sonner";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowRight,
  Calendar,
  Camera,
  Coins,
  FolderGit2,
  History,
  Mail,
  Trash2,
  User as UserIcon,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export type UserProfile = {
  id: string;
  name: string;
  firstName: string | null;
  lastName: string | null;
  email: string;
  image: string | null;
  credits: number;
  createdAt: string;
  savedQuestionsCount: number;
  projectsCount: number;
};

export default function ProfilePage() {
  const queryClient = useQueryClient();
  const fileInputRef = React.useRef<HTMLInputElement>(null);

  const { data: profile, isLoading } = useQuery({
    queryKey: ["profile"],
    queryFn: async () => {
      const res = await axios.get<UserProfile>("/api/profile");
      return res.data;
    },
  });

  const [firstName, setFirstName] = React.useState("");
  const [lastName, setLastName] = React.useState("");
  const [saving, setSaving] = React.useState(false);
  const [uploading, setUploading] = React.useState(false);
  const [removing, setRemoving] = React.useState(false);

  React.useEffect(() => {
    if (profile) {
      setFirstName(profile.firstName ?? "");
      setLastName(profile.lastName ?? "");
    }
  }, [profile]);

  const handleImageChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      toast.error("Please select an image file.");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      toast.error("Image must be 5MB or smaller.");
      return;
    }

    const formData = new FormData();
    formData.append("image", file);

    setUploading(true);
    try {
      await axios.patch("/api/profile", formData);
      await queryClient.invalidateQueries({ queryKey: ["profile"] });
      toast.success("Profile picture updated");
    } catch {
      toast.error("Failed to upload profile picture");
    } finally {
      setUploading(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    }
  };

  const handleRemoveImage = async () => {
    if (!profile?.image || removing || uploading) return;

    setRemoving(true);
    try {
      await axios.delete("/api/profile/image");
      await queryClient.invalidateQueries({ queryKey: ["profile"] });
      toast.success("Profile picture removed");
    } catch {
      toast.error("Failed to remove profile picture");
    } finally {
      setRemoving(false);
    }
  };

  const handleSaveDetails = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firstName.trim() && !lastName.trim()) {
      toast.error("First name or last name is required.");
      return;
    }

    setSaving(true);
    try {
      await axios.patch("/api/profile", {
        firstName: firstName.trim(),
        lastName: lastName.trim(),
      });
      await queryClient.invalidateQueries({ queryKey: ["profile"] });
      toast.success("Profile updated");
    } catch {
      toast.error("Failed to update profile");
    } finally {
      setSaving(false);
    }
  };

  const joinedName = [profile?.firstName, profile?.lastName]
    .filter(Boolean)
    .join(" ");
  const fullName = joinedName.length > 0 ? joinedName : (profile?.name ?? "");
  const displayInitial = (fullName[0] ?? "U").toUpperCase();

  if (isLoading) {
    return (
      <div className="mx-auto max-w-4xl space-y-6">
        <div className="bg-muted h-32 animate-pulse rounded-xl" />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="bg-muted h-28 animate-pulse rounded-xl" />
          <div className="bg-muted h-28 animate-pulse rounded-xl" />
          <div className="bg-muted h-28 animate-pulse rounded-xl" />
        </div>
        <div className="bg-muted h-64 animate-pulse rounded-xl" />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-4xl space-y-3">
      <div>
        <h1 className="text-3xl font-bold">Profile</h1>
        <p className="text-muted-foreground text-sm">
          Manage your account details, avatar, and activity overview.
        </p>
      </div>

      {/* Avatar & Identity Card */}
      <Card size="sm">
        <CardContent className="flex flex-col items-start gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-4">
            <div className="relative">
              {profile?.image ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={profile.image}
                  alt={fullName}
                  className="size-16 rounded-full border object-cover"
                />
              ) : (
                <div className="bg-primary text-primary-foreground flex size-16 items-center justify-center rounded-full text-xl font-bold">
                  {displayInitial}
                </div>
              )}

              <button
                type="button"
                aria-label="Upload profile image"
                disabled={uploading || removing}
                onClick={() => fileInputRef.current?.click()}
                className="bg-primary text-primary-foreground hover:bg-primary/90 absolute right-0 bottom-0 flex size-6 cursor-pointer items-center justify-center rounded-full border-2 border-white shadow-sm"
              >
                <Camera className="size-3" />
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={handleImageChange}
              />
            </div>

            <div className="space-y-0.5">
              <h2 className="text-2xl font-semibold">{fullName}</h2>
              <p className="text-muted-foreground flex items-center gap-1.5 text-sm">
                <Mail className="size-4" />
                <span>{profile?.email}</span>
              </p>
              {profile?.createdAt && (
                <p className="text-muted-foreground flex items-center gap-1.5 text-sm">
                  <Calendar className="size-4" />
                  <span>
                    Member since{" "}
                    {new Date(profile.createdAt).toLocaleDateString()}
                  </span>
                </p>
              )}
            </div>
          </div>

          <div className="flex w-full flex-col justify-center gap-2 sm:w-auto">
            <Button
              type="button"
              variant="outline"
              disabled={uploading || removing}
              onClick={() => fileInputRef.current?.click()}
              className="w-full"
            >
              <Camera className="mr-2 size-4" />
              {uploading ? "Uploading…" : "Change Photo"}
            </Button>

            <Button
              type="button"
              variant="destructive"
              disabled={!profile?.image || uploading || removing}
              onClick={handleRemoveImage}
              className="w-full"
            >
              <Trash2 className="mr-2 size-4" />
              {removing ? "Removing…" : "Remove Photo"}
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Quick Stats Cards */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <Link href="/billing" className="group block">
          <Card size="sm" className="transition-shadow group-hover:shadow-md">
            <CardHeader className="pb-1">
              <div className="flex items-center justify-between">
                <CardDescription className="text-sm">Available Credits</CardDescription>
                <Coins className="size-4 text-black" />
              </div>
              <CardTitle className="!text-3xl font-bold">
                {profile?.credits ?? 0}
              </CardTitle>
            </CardHeader>
            <CardContent className="text-muted-foreground flex items-center justify-between text-xs">
              <span>Manage billing &amp; credits</span>
              <ArrowRight className="size-3.5 transition-transform group-hover:translate-x-0.5" />
            </CardContent>
          </Card>
        </Link>

        <Link href="/QA" className="group block">
          <Card size="sm" className="transition-shadow group-hover:shadow-md">
            <CardHeader className="pb-1">
              <div className="flex items-center justify-between">
                <CardDescription className="text-sm">Saved Chat History</CardDescription>
                <History className="size-4 text-black" />
              </div>
              <CardTitle className="!text-3xl font-bold">
                {profile?.savedQuestionsCount ?? 0}
              </CardTitle>
            </CardHeader>
            <CardContent className="text-muted-foreground flex items-center justify-between text-xs">
              <span>View saved Q&amp;A</span>
              <ArrowRight className="size-3.5 transition-transform group-hover:translate-x-0.5" />
            </CardContent>
          </Card>
        </Link>

        <Link href="/dashboard" className="group block">
          <Card size="sm" className="transition-shadow group-hover:shadow-md">
            <CardHeader className="pb-1">
              <div className="flex items-center justify-between">
                <CardDescription className="text-sm">Active Projects</CardDescription>
                <FolderGit2 className="size-4 text-black" />
              </div>
              <CardTitle className="!text-3xl font-bold">
                {profile?.projectsCount ?? 0}
              </CardTitle>
            </CardHeader>
            <CardContent className="text-muted-foreground flex items-center justify-between text-xs">
              <span>Go to dashboard</span>
              <ArrowRight className="size-3.5 transition-transform group-hover:translate-x-0.5" />
            </CardContent>
          </Card>
        </Link>
      </div>

      {/* Edit Profile Details */}
      <Card size="sm">
        <CardHeader>
          <div className="flex items-center gap-2">
            <UserIcon className="size-4 text-black" />
            <CardTitle className="!text-lg font-semibold">Personal Information</CardTitle>
          </div>
          <CardDescription className="text-sm">
            Update your name as it appears across GitPulse.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSaveDetails} className="space-y-3">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <Label htmlFor="firstName">First Name</Label>
                <Input
                  id="firstName"
                  value={firstName}
                  onChange={(e) => setFirstName(e.target.value)}
                  placeholder="First name"
                  disabled={saving}
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="lastName">Last Name</Label>
                <Input
                  id="lastName"
                  value={lastName}
                  onChange={(e) => setLastName(e.target.value)}
                  placeholder="Last name"
                  disabled={saving}
                />
              </div>
            </div>

            <div className="space-y-1">
              <Label htmlFor="email">Email</Label>
              <Input
                id="email"
                value={profile?.email ?? ""}
                disabled
                className="bg-muted/50"
              />
            </div>

            <div className="flex justify-end">
              <Button type="submit" disabled={saving}>
                {saving ? "Saving…" : "Save Changes"}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
