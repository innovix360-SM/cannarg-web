import React, { useState, useEffect } from "react";
import { base44 } from "@/api/base44Client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { entities } from "@/api/entities";
import { useAuth } from "@/lib/AuthContext";
import { Link } from "react-router-dom";
import { createPageUrl } from "@/utils";
import {
  ArrowLeft, MapPin, Phone, Mail, Flower2, Droplets, Cookie,
  ThumbsUp, ThumbsDown, Send, ShoppingBag, Star, MessageCircle
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { toast } from "sonner";
import ReviewItem from "../components/dispensary/ReviewItem";
import OrderForm from "../components/orders/OrderForm";

const productIcons = { flores: Flower2, aceite: Droplets, comestibles: Cookie };
const typeLabels = { cultivador: "Cultivador", ong: "ONG", dispensario: "Dispensario" };

export default function DispensaryDetail() {
  const id = new URLSearchParams(window.location.search).get("id");
  const queryClient = useQueryClient();
  const [patient, setPatient] = useState(null);
  const [reviewType, setReviewType] = useState("positiva");
  const [reviewComment, setReviewComment] = useState("");
  const [txOpen, setTxOpen] = useState(false);
  const [txData, setTxData] = useState({ product_type: "flores", product_name: "", quantity: 1, unit: "gramos", amount: 0 });

  useEffect(() => {
    base44.auth.me().then(async (u) => {
      const patients = await entities.Patient.filter({ email: u.email });
      if (patients.length > 0) setPatient(patients[0]);
    }).catch(() => {});
  }, []);

  const { data: dispensary, isLoading } = useQuery({
    queryKey: ["dispensary", id],
    queryFn: async () => {
      const list = await entities.Dispensary.filter({ id });
      return list[0];
    },
    enabled: !!id,
  });

  const { data: reviews = [] } = useQuery({
    queryKey: ["reviews", id],
    queryFn: () => entities.Review.filter({ dispensary_id: id }, "-created_date"),
    enabled: !!id,
  });

  const { data: myReview = [] } = useQuery({
    queryKey: ["my-review", patient?.id, id],
    queryFn: () => entities.Review.filter({ patient_id: patient.id, dispensary_id: id }),
    enabled: !!patient && !!id,
  });
  const alreadyReviewed = myReview.length > 0;

  const reviewMutation = useMutation({
    mutationFn: async () => {
      await entities.Review.create({
        patient_id: patient.id,
        dispensary_id: id,
        type: reviewType,
        comment: reviewComment,
        patient_name: patient.full_name,
        dispensary_name: dispensary.name,
      });
      const field = reviewType === "positiva" ? "positive_reviews" : "negative_reviews";
      await entities.Dispensary.update(id, {
        [field]: (dispensary[field] || 0) + 1,
        total_reviews: (dispensary.total_reviews || 0) + 1,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["reviews", id] });
      queryClient.invalidateQueries({ queryKey: ["dispensary", id] });
      setReviewComment("");
      toast.success("Reseña enviada");
    },
  });

  const txMutation = useMutation({
    mutationFn: async () => {
      await entities.Transaction.create({
        patient_id: patient.id,
        dispensary_id: id,
        dispensary_name: dispensary.name,
        ...txData,
        points_earned: 1,
      });
      await entities.Patient.update(patient.id, {
        points: (patient.points || 0) + 1,
      });
      setPatient({ ...patient, points: (patient.points || 0) + 1 });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["my-transactions"] });
      setTxOpen(false);
      setTxData({ product_type: "flores", product_name: "", quantity: 1, unit: "gramos", amount: 0 });
      toast.success("Compra registrada. ¡Ganaste 1 punto!");
    },
  });

  if (isLoading || !dispensary) {
    return <div className="flex justify-center py-20"><div className="w-8 h-8 border-2 border-emerald-500 border-t-transparent rounded-full animate-spin" /></div>;
  }

  const totalReviews = (dispensary.positive_reviews || 0) + (dispensary.negative_reviews || 0);
  const positivePercent = totalReviews > 0 ? Math.round(((dispensary.positive_reviews || 0) / totalReviews) * 100) : 0;

  return (
    <div className="space-y-6">
      <Link to={createPageUrl("Dispensaries")} className="inline-flex items-center gap-2 text-sm text-stone-500 hover:text-emerald-600 transition-colors">
        <ArrowLeft className="w-4 h-4" /> Volver a dispensarios
      </Link>

      {/* Header */}
      <div className="bg-white rounded-2xl border border-stone-200/60 overflow-hidden shadow-sm">
        <div className="h-48 bg-gradient-to-br from-emerald-100 to-green-50 relative">
          {dispensary.cover_url && <img src={dispensary.cover_url} alt="" className="w-full h-full object-cover" />}
        </div>
        <div className="p-6 sm:p-8 -mt-12 relative">
          <div className="flex flex-col sm:flex-row sm:items-end gap-4">
            {dispensary.logo_url ? (
              <img src={dispensary.logo_url} alt="" className="w-20 h-20 rounded-2xl object-cover border-4 border-white shadow-lg" />
            ) : (
              <div className="w-20 h-20 rounded-2xl bg-emerald-500 border-4 border-white shadow-lg flex items-center justify-center">
                <span className="text-3xl font-bold text-white">{dispensary.name?.[0]}</span>
              </div>
            )}
            <div className="flex-1">
              <div className="flex items-center gap-2 mb-1">
                <h1 className="text-2xl font-bold text-stone-900">{dispensary.name}</h1>
                <Badge className="bg-emerald-100 text-emerald-700 border-0">{typeLabels[dispensary.type]}</Badge>
              </div>
              {dispensary.address && (
                <p className="flex items-center gap-1.5 text-sm text-stone-500">
                  <MapPin className="w-3.5 h-3.5" /> {dispensary.address}, {dispensary.city}, {dispensary.province}
                </p>
              )}
            </div>
            {patient && (
              <div className="flex gap-2 flex-wrap">
                <Link
                  to={createPageUrl("Chat") + `?dispensary_id=${id}&dispensary_name=${encodeURIComponent(dispensary.name)}`}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-stone-200 text-sm font-medium text-stone-700 hover:bg-stone-50 transition-colors"
                >
                  <MessageCircle className="w-4 h-4" /> Enviar Mensaje
                </Link>
                <OrderForm
                  dispensary={dispensary}
                  patient={patient}
                  onSuccess={() => {}}
                />
                <Dialog open={txOpen} onOpenChange={setTxOpen}>
                  <DialogTrigger asChild>
                    <Button className="bg-emerald-600 hover:bg-emerald-700 rounded-xl gap-2">
                      <ShoppingBag className="w-4 h-4" /> Registrar Compra
                    </Button>
                  </DialogTrigger>
                  <DialogContent>
                    <DialogHeader>
                      <DialogTitle>Registrar Compra en {dispensary.name}</DialogTitle>
                    </DialogHeader>
                    <div className="space-y-4 mt-2">
                      <Select value={txData.product_type} onValueChange={(v) => setTxData({ ...txData, product_type: v })}>
                        <SelectTrigger><SelectValue /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="flores">Flores</SelectItem>
                          <SelectItem value="aceite">Aceite</SelectItem>
                          <SelectItem value="comestibles">Comestibles</SelectItem>
                        </SelectContent>
                      </Select>
                      <Input placeholder="Nombre del producto" value={txData.product_name} onChange={(e) => setTxData({ ...txData, product_name: e.target.value })} />
                      <div className="grid grid-cols-2 gap-3">
                        <Input type="number" placeholder="Cantidad" value={txData.quantity} onChange={(e) => setTxData({ ...txData, quantity: Number(e.target.value) })} />
                        <Select value={txData.unit} onValueChange={(v) => setTxData({ ...txData, unit: v })}>
                          <SelectTrigger><SelectValue /></SelectTrigger>
                          <SelectContent>
                            <SelectItem value="gramos">Gramos</SelectItem>
                            <SelectItem value="ml">ML</SelectItem>
                            <SelectItem value="unidades">Unidades</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                      <Input type="number" placeholder="Monto ($)" value={txData.amount || ""} onChange={(e) => setTxData({ ...txData, amount: Number(e.target.value) })} />
                      <div className="bg-emerald-50 rounded-xl p-3 flex items-center gap-2">
                        <Star className="w-4 h-4 text-emerald-600" />
                        <span className="text-sm text-emerald-700 font-medium">Ganarás 1 punto por esta compra</span>
                      </div>
                      <Button onClick={() => txMutation.mutate()} disabled={txMutation.isPending} className="w-full bg-emerald-600 hover:bg-emerald-700 rounded-xl">
                        {txMutation.isPending ? "Registrando..." : "Confirmar Compra"}
                      </Button>
                    </div>
                  </DialogContent>
                </Dialog>
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="grid lg:grid-cols-3 gap-6">
        {/* Info */}
        <div className="lg:col-span-2 space-y-6">
          {dispensary.description && (
            <div className="bg-white rounded-2xl border border-stone-200/60 p-6 shadow-sm">
              <h2 className="font-semibold text-stone-900 mb-2">Descripción</h2>
              <p className="text-sm text-stone-600 leading-relaxed">{dispensary.description}</p>
            </div>
          )}

          {/* Products */}
          <div className="bg-white rounded-2xl border border-stone-200/60 p-6 shadow-sm">
            <h2 className="font-semibold text-stone-900 mb-4">Productos Disponibles</h2>
            <div className="flex gap-3 flex-wrap">
              {dispensary.products_available?.map((p) => {
                const Icon = productIcons[p];
                return (
                  <div key={p} className="flex items-center gap-2.5 bg-stone-50 rounded-xl px-4 py-3 border border-stone-100">
                    {Icon && <Icon className="w-5 h-5 text-emerald-600" />}
                    <span className="text-sm font-medium text-stone-700">{p.charAt(0).toUpperCase() + p.slice(1)}</span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Reviews */}
          <div className="bg-white rounded-2xl border border-stone-200/60 p-6 shadow-sm">
            <h2 className="font-semibold text-stone-900 mb-4">Reseñas ({totalReviews})</h2>
            
            {patient && (
              alreadyReviewed ? (
                <div className="mb-6 p-4 bg-stone-50 rounded-xl text-sm text-stone-500 text-center">
                  Ya enviaste una reseña para este dispensario.
                </div>
              ) : (
                <div className="mb-6 p-4 bg-stone-50 rounded-xl space-y-3">
                  <div className="flex gap-2">
                    <Button
                      variant={reviewType === "positiva" ? "default" : "outline"}
                      size="sm"
                      onClick={() => setReviewType("positiva")}
                      className={`rounded-xl gap-1.5 ${reviewType === "positiva" ? "bg-emerald-600 hover:bg-emerald-700" : ""}`}
                    >
                      <ThumbsUp className="w-3.5 h-3.5" /> Positiva
                    </Button>
                    <Button
                      variant={reviewType === "negativa" ? "default" : "outline"}
                      size="sm"
                      onClick={() => setReviewType("negativa")}
                      className={`rounded-xl gap-1.5 ${reviewType === "negativa" ? "bg-red-500 hover:bg-red-600" : ""}`}
                    >
                      <ThumbsDown className="w-3.5 h-3.5" /> Negativa
                    </Button>
                  </div>
                  <Textarea
                    placeholder="Contá tu experiencia..."
                    value={reviewComment}
                    onChange={(e) => setReviewComment(e.target.value)}
                    className="rounded-xl"
                  />
                  <Button
                    onClick={() => reviewMutation.mutate()}
                    disabled={reviewMutation.isPending}
                    className="bg-emerald-600 hover:bg-emerald-700 rounded-xl gap-2"
                    size="sm"
                  >
                    <Send className="w-3.5 h-3.5" /> Enviar Reseña
                  </Button>
                </div>
              )
            )}

            {reviews.length === 0 ? (
              <p className="text-sm text-stone-400 text-center py-6">Aún no hay reseñas</p>
            ) : (
              <div className="divide-y divide-stone-100">
                {reviews.map((r) => <ReviewItem key={r.id} review={r} />)}
              </div>
            )}
          </div>
        </div>

        {/* Sidebar */}
        <div className="space-y-4">
          {/* Rating */}
          <div className="bg-white rounded-2xl border border-stone-200/60 p-6 shadow-sm text-center">
            <div className={`text-4xl font-bold mb-1 ${positivePercent >= 70 ? "text-emerald-600" : positivePercent >= 40 ? "text-amber-600" : "text-red-500"}`}>
              {positivePercent}%
            </div>
            <p className="text-sm text-stone-500 mb-4">Aprobación</p>
            <div className="flex justify-center gap-6">
              <div className="text-center">
                <div className="flex items-center gap-1 text-emerald-600 font-semibold">
                  <ThumbsUp className="w-4 h-4" /> {dispensary.positive_reviews || 0}
                </div>
                <p className="text-xs text-stone-400">Positivas</p>
              </div>
              <div className="text-center">
                <div className="flex items-center gap-1 text-red-400 font-semibold">
                  <ThumbsDown className="w-4 h-4" /> {dispensary.negative_reviews || 0}
                </div>
                <p className="text-xs text-stone-400">Negativas</p>
              </div>
            </div>
          </div>

          {/* Contact */}
          <div className="bg-white rounded-2xl border border-stone-200/60 p-6 shadow-sm space-y-3">
            <h3 className="font-semibold text-stone-900">Contacto</h3>
            {dispensary.phone && (
              <a href={`tel:${dispensary.phone}`} className="flex items-center gap-2.5 text-sm text-stone-600 hover:text-emerald-600 transition-colors">
                <Phone className="w-4 h-4 text-stone-400" /> {dispensary.phone}
              </a>
            )}
            {dispensary.email && (
              <a href={`mailto:${dispensary.email}`} className="flex items-center gap-2.5 text-sm text-stone-600 hover:text-emerald-600 transition-colors">
                <Mail className="w-4 h-4 text-stone-400" /> {dispensary.email}
              </a>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}