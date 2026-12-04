import { useState, useEffect } from "react";
import { Button } from "../../components/ui/button";
import { Input } from "../../components/ui/input";
import { Label } from "../../components/ui/label";
import { Modal } from "../../components/ui/modal";
import { Loader2Icon } from "lucide-react";
import { useToast } from "../../hooks/use-toast";
import { supabase } from "../../lib/supabase/client";
import { fetchEquipmentOptions, fetchEquipmentConflicts } from "../../lib/supabase/equipment";
import EquipmentSelect from "./EquipmentSelect";

// "Equipments Updation" (admin): sets / changes Equipments Needed on a ticket's saved TADA.
// Render only while a ticket is selected. onSaved runs after a successful save (the page reloads).
export default function EquipmentsModal({ ticket, onClose, onSaved }) {
  const { toast } = useToast();
  const [saving, setSaving] = useState(false);
  const [ids, setIds] = useState(ticket.equipmentIds || []);
  const [options, setOptions] = useState([]);
  const [conflicts, setConflicts] = useState([]);

  useEffect(() => {
    fetchEquipmentOptions()
      .then(setOptions)
      .catch((e) => {
        console.error("Error loading equipment list:", e);
        toast({ title: "Error", description: "Failed to load the equipment list", variant: "destructive" });
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Warn (never block) when another ticket already holds a chosen item in this travel window.
  useEffect(() => {
    if (ids.length === 0 || !ticket.travelDate) {
      setConflicts([]);
      return;
    }
    let cancelled = false;
    fetchEquipmentConflicts(ids, ticket.travelDate, ticket.returnDate, ticket.ticketUuid)
      .then((c) => !cancelled && setConflicts(c))
      .catch((e) => console.error("Error checking equipment reservations:", e));
    return () => {
      cancelled = true;
    };
  }, [ids, ticket.travelDate, ticket.returnDate, ticket.ticketUuid]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (ids.length === 0) {
      toast({ title: "Error", description: "Please select at least one Equipment", variant: "destructive" });
      return;
    }
    setSaving(true);
    try {
      const { data, error } = await supabase
        .from("sss_tada")
        .update({ equipments_needed: ids })
        .eq("ticket_uuid", ticket.ticketUuid)
        .select("id");
      if (error) throw error;
      if (!data?.length) throw new Error("This ticket's TADA record was not found");
      toast({ title: "Success", description: "Equipments updated" });
      onClose();
      onSaved();
    } catch (error) {
      console.error("Error updating equipments:", error);
      toast({ title: "Error", description: error.message || "Failed to update equipments", variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal isOpen onClose={onClose} title="Equipments Updation" size="2xl">
      <form onSubmit={handleSubmit} className="grid grid-cols-1 gap-4 p-6 md:grid-cols-2">
        {[
          ["eq-ticketId", "Ticket ID", ticket.ticketId],
          ["eq-clientName", "Client Name", ticket.clientName],
          ["eq-machineName", "Machine Name", ticket.machineName],
          ["eq-engineer", "Engineer Assign", ticket.engineerAssign],
        ].map(([id, label, value]) => (
          <div key={id} className="space-y-1">
            <Label htmlFor={id} className="text-muted-foreground">{label}</Label>
            <Input id={id} value={value || ""} disabled className="bg-muted" />
          </div>
        ))}

        <div className="space-y-1 md:col-span-2">
          <Label className="text-muted-foreground">Equipments Needed *</Label>
          <EquipmentSelect options={options} value={ids} onChange={setIds} conflicts={conflicts} />
        </div>

        <div className="flex justify-end gap-3 border-t border-border pt-4 md:col-span-2">
          <Button type="button" variant="outline" onClick={onClose} disabled={saving} data-testid="button-cancel-equipments">
            Cancel
          </Button>
          <Button type="submit" disabled={saving} data-testid="button-save-equipments">
            {saving && <Loader2Icon className="mr-2 h-4 w-4 animate-spin" />}
            Save
          </Button>
        </div>
      </form>
    </Modal>
  );
}
