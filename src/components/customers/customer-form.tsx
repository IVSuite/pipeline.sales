"use client";

import { useEffect } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Modal } from "@/components/ui/modal";
import { Button } from "@/components/ui/button";
import { Input, Label, FieldError, Select } from "@/components/ui/input";
import { customerSchema, type CustomerInput } from "@/lib/validation/schemas";
import { useProfiles } from "@/hooks/use-profiles";
import { useResourceList } from "@/hooks/use-resource";
import type { CustomerWithRelations, CompanyWithRelations } from "@/types/api";
import { useI18n } from "@/lib/i18n/language-provider";

export function CustomerForm({
  open,
  onClose,
  onSubmit,
  customer,
  submitting,
}: {
  open: boolean;
  onClose: () => void;
  onSubmit: (values: CustomerInput) => void;
  customer?: CustomerWithRelations;
  submitting?: boolean;
}) {
  const { t, tMsg } = useI18n();
  const { data: profilesData } = useProfiles();
  const { data: companiesData } = useResourceList<CompanyWithRelations>("companies", { pageSize: 100 });
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<CustomerInput>({ resolver: zodResolver(customerSchema) });

  useEffect(() => {
    if (open) {
      reset({
        full_name: customer?.full_name ?? "",
        email: customer?.email ?? "",
        phone: customer?.phone ?? "",
        company_id: customer?.company_id ?? "",
        assigned_to: customer?.assigned_to ?? "",
      });
    }
  }, [open, customer, reset]);

  return (
    <Modal open={open} onClose={onClose} title={customer ? t("customers.edit") : t("customers.new")}>
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
        <div>
          <Label htmlFor="full_name">{t("field.fullName")}</Label>
          <Input id="full_name" {...register("full_name")} />
          <FieldError>{tMsg(errors.full_name?.message)}</FieldError>
        </div>
        <div className="grid grid-cols-2 gap-4">
          <div>
            <Label htmlFor="email">{t("field.email")}</Label>
            <Input id="email" type="email" {...register("email")} />
            <FieldError>{tMsg(errors.email?.message)}</FieldError>
          </div>
          <div>
            <Label htmlFor="phone">{t("field.phone")}</Label>
            <Input id="phone" {...register("phone")} />
          </div>
        </div>
        <div className="grid grid-cols-2 gap-4">
          <div>
            <Label htmlFor="company_id">{t("field.company")}</Label>
            <Select id="company_id" {...register("company_id")}>
              <option value="">{t("common.none")}</option>
              {companiesData?.data.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </Select>
          </div>
          <div>
            <Label htmlFor="assigned_to">{t("field.assignedTo")}</Label>
            <Select id="assigned_to" {...register("assigned_to")}>
              <option value="">{t("common.unassigned")}</option>
              {profilesData?.data.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.full_name}
                </option>
              ))}
            </Select>
          </div>
        </div>
        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="outline" onClick={onClose}>
            {t("common.cancel")}
          </Button>
          <Button type="submit" loading={submitting}>
            {customer ? t("common.saveChanges") : t("customers.create")}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
