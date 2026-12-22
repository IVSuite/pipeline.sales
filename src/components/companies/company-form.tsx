"use client";

import { useEffect } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Modal } from "@/components/ui/modal";
import { Button } from "@/components/ui/button";
import { Input, Label, FieldError, Select } from "@/components/ui/input";
import { companySchema, type CompanyInput } from "@/lib/validation/schemas";
import { useProfiles } from "@/hooks/use-profiles";
import type { CompanyWithRelations } from "@/types/api";
import { useI18n } from "@/lib/i18n/language-provider";

export function CompanyForm({
  open,
  onClose,
  onSubmit,
  company,
  submitting,
}: {
  open: boolean;
  onClose: () => void;
  onSubmit: (values: CompanyInput) => void;
  company?: CompanyWithRelations;
  submitting?: boolean;
}) {
  const { t, tMsg } = useI18n();
  const { data: profilesData } = useProfiles();
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<CompanyInput>({ resolver: zodResolver(companySchema) });

  useEffect(() => {
    if (open) {
      reset({
        name: company?.name ?? "",
        industry: company?.industry ?? "",
        website: company?.website ?? "",
        phone: company?.phone ?? "",
        address: company?.address ?? "",
        owner_id: company?.owner_id ?? "",
      });
    }
  }, [open, company, reset]);

  return (
    <Modal open={open} onClose={onClose} title={company ? t("companies.edit") : t("companies.new")}>
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
        <div>
          <Label htmlFor="name">{t("field.companyName")}</Label>
          <Input id="name" {...register("name")} />
          <FieldError>{tMsg(errors.name?.message)}</FieldError>
        </div>
        <div className="grid grid-cols-2 gap-4">
          <div>
            <Label htmlFor="industry">{t("field.industry")}</Label>
            <Input id="industry" {...register("industry")} />
          </div>
          <div>
            <Label htmlFor="website">{t("field.website")}</Label>
            <Input id="website" {...register("website")} />
          </div>
        </div>
        <div className="grid grid-cols-2 gap-4">
          <div>
            <Label htmlFor="phone">{t("field.phone")}</Label>
            <Input id="phone" {...register("phone")} />
          </div>
          <div>
            <Label htmlFor="owner_id">{t("field.owner")}</Label>
            <Select id="owner_id" {...register("owner_id")}>
              <option value="">{t("common.unassigned")}</option>
              {profilesData?.data.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.full_name}
                </option>
              ))}
            </Select>
          </div>
        </div>
        <div>
          <Label htmlFor="address">{t("field.address")}</Label>
          <Input id="address" {...register("address")} />
        </div>
        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="outline" onClick={onClose}>
            {t("common.cancel")}
          </Button>
          <Button type="submit" loading={submitting}>
            {company ? t("common.saveChanges") : t("companies.create")}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
