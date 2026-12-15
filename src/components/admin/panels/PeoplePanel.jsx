import React from "react";
import { useQuery } from "@tanstack/react-query";
import AdminWorkspace from "../AdminWorkspace";
import { Users, UserPlus, Ban, UserCheck } from "lucide-react";
import { base44 } from "@/api/base44Client";
import UsersManager from "../UsersManager";
import UserInviteManager from "../UserInviteManager";
import BansManager from "../BansManager";
import RegistrationsTable from "../RegistrationsTable";

export default function PeoplePanel() {
  const { data: registrations = [] } = useQuery({ queryKey: ["registrations"], queryFn: () => base44.entities.InterestRegistration.list("-created_date", 1000) });

  const tabs = [
    { id: "users", label: "Accounts", icon: Users, content: <UsersManager /> },
    { id: "registrations", label: "Registrations", icon: UserCheck, count: registrations.length, content: <RegistrationsTable registrations={registrations} /> },
    { id: "invites", label: "Invites & handover", icon: UserPlus, content: <UserInviteManager /> },
    { id: "bans", label: "Bans & blocks", icon: Ban, content: <BansManager /> },
  ];

  return <AdminWorkspace label="People tools" tabs={tabs} />;
}
