"use client";

import { useState } from "react";
import type { ApiUser } from "@/features/users/type";
import { cn } from "@/lib/utils";
import { useTranslation } from "@/lib/i18n";
import { FriendsRequests } from "./components/FriendsRequests";
import { FriendsList } from "./components/FriendsList";
import { SearchFriend } from "./components/SearchFriend";
import { Header } from "@/components/header";
import { useUserGetAll } from "@/features/users/hooks/user-get-all.hook";
import { Footer } from "@/components/footer";

type TabType = "requests" | "friends";

export default function FriendsPage() {
	const { t } = useTranslation();
	const [activeTab, setActiveTab] = useState<TabType>("requests");
	const { data: usersData, isLoading: usersLoading } = useUserGetAll();

	// Extrair o array de usuários corretamente
	const users: ApiUser[] = Array.isArray(usersData?.data) ? usersData?.data : [];
	return (
		<main className="min-h-screen pt-24 pb-12">
			<Header />
			<div className="mx-auto max-w-7xl px-4 sm:px-6">
				{/* Header */}
				<div className="mb-8">
					<h1 className="font-mono text-3xl font-bold tracking-widest mb-2">
						{t("nav.friends")}
					</h1>
					<p className="font-mono text-xs text-muted-foreground uppercase tracking-wider">
						Gerencie seus amigos e pedidos de amizade
					</p>
				</div>

				{/* Tabs */}
				<div className="w-full flex justify-between">
					<div className="flex gap-2 mb-8 border-b border-border/50">
						<button
							onClick={() => setActiveTab("requests")}
							className={cn(
								"px-4 py-3 font-mono text-sm uppercase tracking-widest transition-all duration-200 border-b-2",
								activeTab === "requests"
									? "border-b-primary text-primary"
									: "border-b-transparent text-muted-foreground hover:text-foreground"
							)}
						>
							Pedidos
						</button>
						<button
							onClick={() => setActiveTab("friends")}
							className={cn(
								"px-4 py-3 font-mono text-sm uppercase tracking-widest transition-all duration-200 border-b-2",
								activeTab === "friends"
									? "border-b-primary text-primary"
									: "border-b-transparent text-muted-foreground hover:text-foreground"
							)}
						>
							Amigos
						</button>
					</div>
					<SearchFriend users={users} />
				</div>

				{/* Content */}
				<div className="animate-in fade-in duration-200">
					{activeTab === "requests" && <FriendsRequests users={users} />}
					{activeTab === "friends" && <FriendsList users={users} />}
				</div>
			</div>
		</main>
	);
}