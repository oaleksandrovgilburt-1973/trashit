import { useState, useEffect, useRef } from "react";
import { useLocation, useSearch } from "wouter";
import { useAuth } from "@/_core/hooks/useAuth";
import { trpc } from "@/lib/trpc";
import { useLanguage } from "@/contexts/LanguageContext";
import MainLayout from "@/components/MainLayout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { toast } from "sonner";
import {
  Trash2, Recycle, Package, HardHat,
  MapPin, Camera, ChevronLeft, AlertTriangle,
  CheckCircle2, Loader2, Navigation, X,
  Check, ChevronsUpDown
} from "lucide-react";
import { normalizeEntrance, normalizeAddress } from "../../../shared/bgAlphabet";

type WasteType = "standard" | "recycling" | "nonstandard" | "construction";

interface WasteTypeCard {
  id: WasteType;
  icon: React.ReactNode;
  titleBg: string;
  titleEn: string;
  descBg: string;
  descEn: string;
  warningBg?: string;
  warningEn?: string;
  creditInfo: string;
  color: string;
}

const WASTE_TYPES: WasteTypeCard[] = [
  {
    id: "standard",
    icon: <Trash2 className="w-8 h-8" />,
    titleBg: "Стандартен битов отпадък",
    titleEn: "Standard Household Waste",
    descBg: "1 плик до ~4кг = 1 стандартен кредит",
    descEn: "1 bag up to ~4kg = 1 standard credit",
    warningBg: "Пликът трябва да е здрав и да е до ~3кг.",
    warningEn: "The bag must be sturdy and up to ~3kg.",
    creditInfo: "1 стандартен кредит",
    color: "from-green-500 to-green-600",
  },
  {
    id: "recycling",
    icon: <Recycle className="w-8 h-8" />,
    titleBg: "Разделно изхвърляне",
    titleEn: "Recycling Collection",
    descBg: "3 плика до 4кг = 1 кредит за разделно събиране",
    descEn: "3 bags up to 4kg = 1 recycling credit",
    creditInfo: "1 кредит за разделно събиране",
    color: "from-blue-500 to-blue-600",
  },
  {
    id: "nonstandard",
    icon: <Package className="w-8 h-8" />,
    titleBg: "Нестандартен битов отпадък",
    titleEn: "Non-Standard Waste",
    descBg: "Голям или нестандартен отпадък — изисква снимка",
    descEn: "Large or non-standard waste — photo required",
    creditInfo: "Цената се определя от работника",
    color: "from-orange-500 to-orange-600",
  },
  {
    id: "construction",
    icon: <HardHat className="w-8 h-8" />,
    titleBg: "Строителен отпадък",
    titleEn: "Construction Waste",
    descBg: "Строителни материали и отпадъци — изисква снимка",
    descEn: "Construction materials and debris — photo required",
    creditInfo: "Цената се определя от работника",
    color: "from-yellow-600 to-yellow-700",
  },
];

// Кога ще е посещението, ако заявката се подаде СЕГА (08:00–17:59 → вечер; 18:00–07:59 → сутрин)
function getVisitWindowText(isBg: boolean): string {
  const h = new Date().getHours();
  if (h >= 8 && h < 18) return isBg ? "днес между 18:00 и 22:00" : "today between 18:00 and 22:00";
  if (h >= 18) return isBg ? "утре между 08:00 и 12:00" : "tomorrow between 08:00 and 12:00";
  return isBg ? "днес между 08:00 и 12:00" : "today between 08:00 and 12:00";
}

export default function WasteDisposal() {
  const [, navigate] = useLocation();
  const search = useSearch();
  const { isAuthenticated } = useAuth();
  const { language } = useLanguage();
  const isBg = language === "bg";

  const [step, setStep] = useState<"select" | "form" | "success">("select");
  const [showSaveAddress, setShowSaveAddress] = useState(false);
  const [selectedType, setSelectedType] = useState<WasteType | null>(null);
  const [quantity, setQuantity] = useState(1);
  const [showWarning, setShowWarning] = useState(false);
  const [cameFromDirectLink, setCameFromDirectLink] = useState(false);
  const [animating, setAnimating] = useState(false);

  // Pre-select type from URL param (e.g. ?type=standard)
  useEffect(() => {
    const params = new URLSearchParams(search);
    const typeParam = params.get("type") as WasteType | null;
    if (typeParam && WASTE_TYPES.find(w => w.id === typeParam)) {
      const wt = WASTE_TYPES.find(w => w.id === typeParam)!;
      setSelectedType(typeParam);
      setCameFromDirectLink(true);
      if (wt.warningBg) {
        setShowWarning(true);
      } else {
        setStep("form");
      }
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Form state
  const [description, setDescription] = useState("");
  const [district, setDistrict] = useState("");
  const [districtOpen, setDistrictOpen] = useState(false);
  const [blok, setBlok] = useState("");
  const [addressSuggestOpen, setAddressSuggestOpen] = useState(false);
  const { data: addressSuggestions } = trpc.requests.addressSuggestions.useQuery(
    { district, query: blok },
    { enabled: !!district && blok.length >= 1 }
  );
  const [vhod, setVhod] = useState("");
  const [etaj, setEtaj] = useState("");
  const [apartament, setApartament] = useState("");
  const [contactPhone, setContactPhone] = useState("");
  const [contactEmail, setContactEmail] = useState("");
  const [gpsLat, setGpsLat] = useState<number | null>(null);
  const [gpsLng, setGpsLng] = useState<number | null>(null);
  const [gpsLoading, setGpsLoading] = useState(false);
  const [imageUrl, setImageUrl] = useState("");
  const [estimatedVolume, setEstimatedVolume] = useState("");
  const [isImageApproved, setIsImageApproved] = useState(false);
  const [estimatedVolumeDescription, setEstimatedVolumeDescription] = useState("");
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Load user profile for auto-fill
  const { data: profile } = trpc.users.getProfile.useQuery(undefined, {
    enabled: isAuthenticated,
  });

  // Load districts
  const { data: citiesData } = trpc.cities.list.useQuery();
  const [selectedCityId, setSelectedCityId] = useState<number | null>(null);
  const [cityOpen, setCityOpen] = useState(false);
  const { data: districtsData } = trpc.districts.list.useQuery();
  const districtsForCity = districtsData?.filter(d => d.cityId === selectedCityId) ?? [];
  // Entrance access check (only when district, blok, vhod are filled)
  const normalizedVhod = vhod ? normalizeEntrance(vhod) : "";
    const { data: entranceCheck } = trpc.entranceAccess.check.useQuery(
    { district, blok, vhod: normalizedVhod },
    { enabled: !!(district && blok && normalizedVhod), refetchInterval: 10000 }
  );
  // Заявка "с присъствие": клиентът потвърждава, че ще е вкъщи и ще отвори входа
  const [onDemandAgreed, setOnDemandAgreed] = useState(false);

  // Auto-fill from profile
  useEffect(() => {
    if (profile) {
      if (profile.addressBlok) setBlok(profile.addressBlok);
      if (profile.addressVhod) setVhod(profile.addressVhod);
      if (profile.addressEtaj) setEtaj(profile.addressEtaj);
      if (profile.addressApartament) setApartament(profile.addressApartament);
      if (profile.addressKvartal) setDistrict(profile.addressKvartal);
      if (profile.phone) setContactPhone(profile.phone);
      if (profile.email) setContactEmail(profile.email);
            // Град: първо по име от профила; ако липсва — по квартала (всеки квартал знае своя град)
      let cityId: number | null = null;
      if (profile.addressCity && citiesData) {
        cityId = citiesData.find(c => c.name === profile.addressCity)?.id ?? null;
      }
      if (!cityId && profile.addressKvartal && districtsData) {
        cityId = districtsData.find(d => d.name === profile.addressKvartal)?.cityId ?? null;
      }
      if (cityId) setSelectedCityId(cityId);
    }
  }, [profile, citiesData, districtsData]);

  const updateProfile = trpc.users.updateProfile.useMutation();

  const createRequest = trpc.requests.create.useMutation({
    onSuccess: () => {
      setStep("success");
      // Show save-address prompt only for authenticated users
      if (isAuthenticated) setShowSaveAddress(true);
    },
    onError: (err) => toast.error(err.message),
  });

  const registerEntrance = trpc.entranceAccess.register.useMutation();

  const estimateVolumeMutation = trpc.requests.estimateVolume.useMutation({
    onSuccess: (data) => {
      setEstimatedVolume(data.volume);
      setEstimatedVolumeDescription(data.description);
      toast.success(isBg ? "Обемът е оценен успешно" : "Volume estimated successfully");
    },
  });

  const moderateImageMutation = trpc.requests.estimateVolume.useMutation({
    onSuccess: (data: any) => {
      if (data?.rejected) {
        setImagePreview(null);
        setImageUrl("");
        setIsImageApproved(false);
        toast.error(isBg ? "⚠️ Тази снимка не е разрешена. Моля качете снимка само на отпадъка без хора или животни." : "⚠️ This image is not allowed. Please upload a photo of waste only, without people or animals.");
        return;
      }
      setIsImageApproved(true);
    },
    onError: (err) => {
      setImagePreview(null);
      setImageUrl("");
      setIsImageApproved(false);
      toast.error(isBg ? "⚠️ Тази снимка не е разрешена. Моля качете снимка само на отпадъка без хора или животни." : "⚠️ This image is not allowed. Please upload a photo of waste only, without people or animals.");
    },
  });

  const handleTypeSelect = (type: WasteType) => {
    setSelectedType(type);
    setQuantity(1);
    const wt = WASTE_TYPES.find(w => w.id === type);
    if (wt?.warningBg) {
      setShowWarning(true);
    } else {
      setAnimating(true);
      setTimeout(() => {
        setStep("form");
        setAnimating(false);
      }, 300);
    }
  };

  const handleBackToSelect = () => {
    navigate("/");
  };

  const handleGetGPS = () => {
    if (!navigator.geolocation) {
      toast.error(isBg ? "GPS не се поддържа от браузъра" : "GPS not supported");
      return;
    }
    setGpsLoading(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setGpsLat(pos.coords.latitude);
        setGpsLng(pos.coords.longitude);
        setGpsLoading(false);
        toast.success(isBg ? "Локацията е засечена" : "Location captured");
      },
      () => {
        setGpsLoading(false);
        toast.error(isBg ? "Не може да се засече локацията" : "Could not get location");
      }
    );
  };

  const handleImageChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setIsImageApproved(false);
    try {
      const bitmap = await createImageBitmap(file);
      const MAX = 800;
      let w = bitmap.width, h = bitmap.height;
      if (w > MAX || h > MAX) {
        if (w > h) { h = Math.round(h * MAX / w); w = MAX; }
        else { w = Math.round(w * MAX / h); h = MAX; }
      }
      const canvas = document.createElement("canvas");
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        toast.error(isBg ? "Грешка при обработка на снимката." : "Error processing the photo.");
        return;
      }
      ctx.drawImage(bitmap, 0, 0, w, h);
      bitmap.close();
      const compressed = canvas.toDataURL("image/jpeg", 0.7);
      setImagePreview(compressed);
      setImageUrl(compressed);
      // Auto-moderate: check for inappropriate content
      moderateImageMutation.mutate({ imageUrl: compressed });
    } catch (err) {
      console.error("Image processing error:", err);
      toast.error(isBg ? "Грешка при обработка на снимката." : "Error processing the photo.");
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedType) return;
    if ((selectedType === "nonstandard" || selectedType === "construction") && imageUrl && !isImageApproved) {
      toast.error(isBg ? "Моля изчакайте проверката на снимката." : "Please wait for image verification.");
      return;
    }
    if (!isAuthenticated) {
      toast.error(isBg ? "Трябва да влезете в акаунта си" : "You must be logged in");
      navigate("/auth");
      return;
    }
    if (!district) {
      toast.error(isBg ? "Изберете квартал" : "Select district");
      return;
    }
    if (!blok || !vhod || !etaj || !apartament) {
      toast.error(isBg ? "Попълнете адреса (блок, вход, етаж, апартамент)" : "Fill in the address (block, entrance, floor, apartment)");
      return;
    }
    if (!contactPhone && !contactEmail) {
      toast.error(isBg ? "Въведете телефон или имейл" : "Enter phone or email");
      return;
    }
    if ((selectedType === "nonstandard" || selectedType === "construction") && !imagePreview) {
      toast.error(isBg ? "Снимката е задължителна за този вид отпадък" : "Photo is required");
      return;
    }
    if ((selectedType === "nonstandard" || selectedType === "construction") && (moderateImageMutation.isPending || !isImageApproved)) {
      toast.error(isBg ? "Моля изчакайте проверката на снимката." : "Please wait for image verification.");
      return;
    }
    // Register entrance in DB on submit (only writes to DB here, not on every keystroke)
    if (district && blok && normalizedVhod) {
      registerEntrance.mutate({
        district, blok, vhod: normalizedVhod,
        contactPhone: contactPhone || undefined,
        contactEmail: contactEmail || undefined,
      });
    }
        // Check entrance access — без достъп: само "с присъствие" (ако кварталът го позволява)
    let isOnDemand = false;
    if (selectedType !== "nonstandard" && selectedType !== "construction") {
      if (district && blok && normalizedVhod && entranceCheck !== undefined && !entranceCheck.approved) {
        if (!entranceCheck.onDemandAllowed) {
          toast.error(isBg
            ? "За този вход все още нямаме осигурен достъп. Ще се свържем с вас скоро на посочения телефон/имейл, за да го осигурим."
            : "We do not yet have access to this entrance. We will contact you shortly at the phone/email you provided to arrange it.",
            { duration: 8000 }
          );
          return;
        }
        if (!contactPhone) {
          toast.error(isBg ? "За заявка „с присъствие“ телефонът е задължителен." : "A phone number is required for a request with presence.");
          return;
        }
        if (!onDemandAgreed) {
          toast.error(isBg ? "Потвърдете, че ще сте вкъщи и ще отворите входната врата." : "Please confirm you'll be home to open the entrance door.");
          return;
        }
        isOnDemand = true;
      }
    }
    createRequest.mutate({
      type: selectedType,
      quantity: (selectedType === "standard" || selectedType === "recycling") ? quantity : undefined,
      description: description || undefined,
      district,
      blok,
      vhod,
      etaj,
      apartament,
      contactPhone: contactPhone || undefined,
      contactEmail: contactEmail || undefined,
      gpsLat: gpsLat ?? undefined,
      gpsLng: gpsLng ?? undefined,
      imageUrl: imageUrl || undefined,
      estimatedVolume: estimatedVolume || undefined,
            estimatedVolumeDescription: estimatedVolumeDescription || undefined,
      accessMode: isOnDemand ? "on_demand" : undefined,
    });
  };

  const selectedWasteType = WASTE_TYPES.find(w => w.id === selectedType);

  return (
    <MainLayout showFooter>
      <div className="max-w-2xl mx-auto px-4 py-6 overflow-hidden">
        {/* Header */}
        <div className="flex items-center gap-3 mb-6">
          {step === "select" ? (
            <button
              onClick={() => navigate("/")}
              className="p-2 rounded-full hover:bg-gray-100 transition-colors"
              title={isBg ? "Назад към начало" : "Back to home"}
            >
              <ChevronLeft className="w-5 h-5 text-gray-600" />
            </button>
          ) : (
            <button
              onClick={() => {
                if (showWarning) { setShowWarning(false); return; }
                if (step === "form") handleBackToSelect();
                else setStep("select");
              }}
              className="p-2 rounded-full hover:bg-gray-100 transition-colors"
            >
              <ChevronLeft className="w-5 h-5 text-gray-600" />
            </button>
          )}
          <div>
            <h1 className="text-2xl font-bold text-gray-900">
              {isBg ? "Изхвърляне на отпадъци" : "Waste Disposal"}
            </h1>
            {step === "form" && selectedWasteType && (
              <p className="text-sm text-gray-500 mt-0.5">
                {isBg ? selectedWasteType.titleBg : selectedWasteType.titleEn}
              </p>
            )}
          </div>
        </div>

        {/* Step: Select waste type */}
        {step === "select" && !showWarning && (
          <div
            className="space-y-3"
            style={{
              transform: animating ? "translateX(-100%)" : "translateX(0)",
              opacity: animating ? 0 : 1,
              transition: "transform 300ms ease-in-out, opacity 300ms ease-in-out",
            }}
          >
            <p className="text-gray-600 mb-4">
              {isBg ? "Изберете вид отпадък:" : "Select waste type:"}
            </p>
            {WASTE_TYPES.map((wt) => (
              <button
                key={wt.id}
                disabled={wt.id === "construction"}
                onClick={() => handleTypeSelect(wt.id)}
                className={`w-full text-left rounded-2xl border border-gray-200 bg-white transition-all p-4 flex items-center gap-4 group ${wt.id === "construction" ? "opacity-50 cursor-not-allowed" : "hover:border-primary hover:shadow-md"}`}
              >
                <div className={`w-14 h-14 rounded-xl bg-gradient-to-br ${wt.color} text-white flex items-center justify-center flex-shrink-0 group-hover:scale-105 transition-transform`}>
                  {wt.icon}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="font-semibold text-gray-900">
                    {isBg ? wt.titleBg : wt.titleEn}
                  </p>
                  <p className="text-sm text-gray-500 mt-0.5">
                    {isBg ? wt.descBg : wt.descEn}
                  </p>
                                    <span className="inline-block mt-1 text-xs font-medium text-primary bg-primary/10 px-2 py-0.5 rounded-full">
                    {wt.id === "construction" ? (isBg ? "Очаквайте скоро" : "Coming soon") : wt.creditInfo}
                  </span>
                </div>
                <ChevronLeft className="w-5 h-5 text-gray-400 rotate-180 flex-shrink-0" />
              </button>
            ))}
          </div>
        )}

        {/* Warning dialog */}
        {showWarning && selectedWasteType?.warningBg && (
          <div className="bg-amber-50 border border-amber-200 rounded-2xl p-6 text-center">
            <AlertTriangle className="w-12 h-12 text-amber-500 mx-auto mb-3" />
            <h2 className="text-lg font-bold text-amber-800 mb-2">
              {isBg ? "Важно предупреждение" : "Important Warning"}
            </h2>
            <p className="text-amber-700 mb-6">
              {isBg ? selectedWasteType.warningBg : selectedWasteType.warningEn}
            </p>
            <div className="flex gap-3 justify-center">
              <Button variant="outline" onClick={() => { if (cameFromDirectLink) { navigate("/"); } else { setShowWarning(false); setStep("select"); } }}>
                {isBg ? "Назад" : "Back"}
              </Button>
              <Button onClick={() => { setShowWarning(false); setStep("form"); }} className="bg-primary hover:bg-primary/90">
                {isBg ? "Разбрах, продължи" : "Understood, continue"}
              </Button>
            </div>
          </div>
        )}

        {/* Step: Form */}
        {step === "form" && !showWarning && (
          <div
            style={{
              transform: animating ? "translateX(100%)" : "translateX(0)",
              opacity: animating ? 0 : 1,
              transition: "transform 300ms ease-in-out, opacity 300ms ease-in-out",
            }}
          >
          {/* X close button */}
          <div className="flex justify-end mb-2">
            <button
              type="button"
              onClick={handleBackToSelect}
              className="p-1.5 rounded-full hover:bg-gray-100 transition-colors text-gray-400 hover:text-gray-700"
              title={isBg ? "Назад към услугите" : "Back to services"}
            >
              <X className="w-5 h-5" />
            </button>
          </div>
          <form onSubmit={handleSubmit} className="space-y-5">
            {/* Credit info banner */}
            {(selectedType === "standard" || selectedType === "recycling") && (
              <div className="space-y-2">
                <Label className="text-sm font-semibold">
                  {isBg ? "Брой пликове" : "Number of bags"}
                </Label>
                <div className="flex gap-2">
                  {[1, 2, 3, 4, 5].map((n) => (
                    <button
                      key={n}
                      type="button"
                      onClick={() => setQuantity(n)}
                      className={`flex-1 py-2 rounded-xl text-sm font-semibold border-2 transition-colors ${
                        quantity === n
                          ? "border-primary bg-primary/10 text-primary"
                          : "border-gray-200 text-gray-500 hover:border-gray-300"
                      }`}
                    >
                      {n}
                    </button>
                  ))}
                </div>
                <p className="text-xs text-gray-500">
                  {isBg
                    ? "Повече от 5 плика? Използвайте \"Нестандартна заявка\"."
                    : "More than 5 bags? Use a \"Non-standard request\" instead."}
                </p>
                <div className="bg-primary/10 border border-primary/20 rounded-xl p-3 flex items-center gap-2">
                  <CheckCircle2 className="w-5 h-5 text-primary flex-shrink-0" />
                  <p className="text-sm text-primary font-medium">
                    {selectedType === "standard"
                      ? (isBg
                          ? `${quantity} ${quantity === 1 ? "плик" : "плика"} = ${quantity} стандартен кредит${quantity === 1 ? "" : "а"} при потвърждение`
                          : `${quantity} ${quantity === 1 ? "bag" : "bags"} = ${quantity} standard credit${quantity === 1 ? "" : "s"} will be deducted`)
                      : (isBg
                          ? `${quantity} кредит${quantity === 1 ? "" : "а"} за разделно събиране (до ${quantity * 3} плика)`
                          : `${quantity} recycling credit${quantity === 1 ? "" : "s"} (up to ${quantity * 3} bags)`)}
                  </p>
                </div>
              </div>
            )}

            {/* Image upload for non-standard/construction */}
            {(selectedType === "nonstandard" || selectedType === "construction") && (
              <div className="space-y-2">
                <Label className="text-sm font-semibold">
                  {isBg ? "Снимка на отпадъка *" : "Photo of waste *"}
                </Label>
                <div
                  onClick={() => fileInputRef.current?.click()}
                  className={`border-2 border-dashed rounded-xl p-4 text-center cursor-pointer transition-colors ${
                    imagePreview ? "border-primary bg-primary/5" : "border-gray-300 hover:border-primary"
                  }`}
                >
                  {imagePreview ? (
                    <div className="space-y-2">
                      <div className="relative">
                        <img src={imagePreview} alt="preview" className={`max-h-40 mx-auto rounded-lg object-contain ${moderateImageMutation.isPending ? "opacity-50" : ""}`} />
                        {moderateImageMutation.isPending && (
                          <div className="absolute inset-0 flex items-center justify-center">
                            <div className="bg-black/50 rounded-xl px-3 py-2 flex items-center gap-2">
                              <Loader2 className="w-4 h-4 text-white animate-spin" />
                              <span className="text-white text-xs font-medium">{isBg ? "Проверка..." : "Checking..."}</span>
                            </div>
                          </div>
                        )}
                      </div>
                      <p className="text-xs text-gray-500">{isBg ? "Кликнете за смяна" : "Click to change"}</p>
                    </div>
                  ) : (
                    <div className="py-4">
                      <Camera className="w-10 h-10 text-gray-400 mx-auto mb-2" />
                      <p className="text-sm text-gray-500">
                        {isBg ? "Кликнете за добавяне на снимка" : "Click to add photo"}
                      </p>
                    </div>
                  )}
                </div>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  capture="environment"
                  className="hidden"
                  onChange={handleImageChange}
                />
                {imagePreview && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => estimateVolumeMutation.mutate({ imageUrl: imageUrl })}
                    disabled={estimateVolumeMutation.isPending}
                    className="w-full"
                  >
                    {estimateVolumeMutation.isPending
                      ? <><Loader2 className="w-4 h-4 mr-2 animate-spin" />{isBg ? "Оценяване..." : "Estimating..."}</>
                      : (isBg ? "Оцени обема автоматично" : "Auto-estimate volume")}
                  </Button>
                )}
                {estimatedVolume && (
                  <div className="bg-blue-50 border border-blue-200 rounded-xl p-3">
                    <p className="text-sm font-semibold text-blue-800">{isBg ? "Прогнозен обем:" : "Estimated volume:"} {estimatedVolume}</p>
                    <p className="text-xs text-blue-600 mt-1">{estimatedVolumeDescription}</p>
                  </div>
                )}
              </div>
            )}

            {/* Description */}
            <div className="space-y-1.5">
              <Label className="text-sm font-semibold">
                {isBg ? "Описание (незадължително)" : "Description (optional)"}
              </Label>
              <Textarea
                value={description}
                onChange={e => setDescription(e.target.value)}
                placeholder={isBg ? "Допълнителна информация..." : "Additional info..."}
                rows={2}
                className="rounded-xl resize-none"
              />
            </div>

            {/* City */}
            <div className="space-y-1.5">
              <Label className="text-sm font-semibold">
                {isBg ? "Град *" : "City *"}
              </Label>
              <Popover open={cityOpen} onOpenChange={setCityOpen}>
                <PopoverTrigger asChild>
                  <button
                    type="button"
                    className="w-full flex items-center justify-between rounded-xl border border-input bg-background px-3 py-2 text-sm"
                  >
                    <span className={selectedCityId ? "" : "text-muted-foreground"}>
                      {citiesData?.find((c) => c.id === selectedCityId)?.name || (isBg ? "Изберете град" : "Select city")}
                    </span>
                    <ChevronsUpDown className="w-4 h-4 opacity-50 flex-shrink-0" />
                  </button>
                </PopoverTrigger>
                <PopoverContent className="p-0 w-[--radix-popover-trigger-width]" align="start">
                  <Command>
                    <CommandInput placeholder={isBg ? "Търси град..." : "Search city..."} />
                    <CommandList>
                      <CommandEmpty>{isBg ? "Няма намерен град" : "No city found"}</CommandEmpty>
                      <CommandGroup>
                        {citiesData?.map((city) => (
                          <CommandItem
                            key={city.id}
                            value={city.name}
                            disabled={!city.isActive}
                            onSelect={() => {
                              if (!city.isActive) return;
                              setSelectedCityId(city.id);
                              setDistrict("");
                              setCityOpen(false);
                            }}
                          >
                            <Check className={`mr-2 w-4 h-4 ${selectedCityId === city.id ? "opacity-100" : "opacity-0"}`} />
                            <span className={!city.isActive ? "text-muted-foreground" : ""}>{city.name}</span>
                            {!city.isActive && <span className="ml-auto text-xs text-muted-foreground">{isBg ? "неактивен" : "inactive"}</span>}
                          </CommandItem>
                        ))}
                      </CommandGroup>
                    </CommandList>
                  </Command>
                </PopoverContent>
              </Popover>
            </div>
            {/* District */}
            <div className="space-y-1.5">
              <Label className="text-sm font-semibold">
                {isBg ? "Квартал *" : "District *"}
              </Label>
              <Popover open={districtOpen} onOpenChange={setDistrictOpen}>
                <PopoverTrigger asChild>
                  <button
                    type="button"
                    className="w-full flex items-center justify-between rounded-xl border border-input bg-background px-3 py-2 text-sm"
                  >
                    <span className={district ? "" : "text-muted-foreground"}>
                      {district || (isBg ? "Изберете квартал" : "Select district")}
                    </span>
                    <ChevronsUpDown className="w-4 h-4 opacity-50 flex-shrink-0" />
                  </button>
                </PopoverTrigger>
                <PopoverContent className="p-0 w-[--radix-popover-trigger-width]" align="start">
                  <Command>
                    <CommandInput placeholder={isBg ? "Търси квартал..." : "Search district..."} />
                    <CommandList>
                      <CommandEmpty>{isBg ? "Няма намерен квартал" : "No district found"}</CommandEmpty>
                      <CommandGroup>
                        {districtsForCity.map((d) => (
                          <CommandItem
                            key={d.id}
                            value={d.name}
                            onSelect={(value) => {
                              setDistrict(value);
                              setDistrictOpen(false);
                            }}
                          >
                            <Check className={`mr-2 w-4 h-4 ${district === d.name ? "opacity-100" : "opacity-0"}`} />
                            {d.name}
                          </CommandItem>
                        ))}
                      </CommandGroup>
                    </CommandList>
                  </Command>
                </PopoverContent>
              </Popover>
            </div>

            {/* Address */}
            <div className="space-y-1.5">
              <Label className="text-sm font-semibold">{isBg ? "Адрес *" : "Address *"}</Label>
              <div className="grid grid-cols-2 gap-3">
                <div className="relative">
                  <Label className="text-xs text-gray-500">{isBg ? "Блок / Улица №" : "Block / Street No."}</Label>
                  <Input
                    value={blok}
                    onChange={e => { setBlok(e.target.value); setAddressSuggestOpen(true); }}
                    onBlur={() => { setBlok(v => normalizeAddress(v)); setTimeout(() => setAddressSuggestOpen(false), 150); }}
                    onFocus={() => setAddressSuggestOpen(true)}
                    placeholder={isBg ? "358 или Ул. Сребърна 26" : "358 or Str. Srebarna 26"}
                    required
                    autoComplete="off"
                    className="rounded-xl mt-1"
                  />
                  {addressSuggestOpen && addressSuggestions && addressSuggestions.length > 0 && (
                    <div className="absolute z-20 mt-1 w-full bg-white border border-gray-200 rounded-xl shadow-lg max-h-48 overflow-y-auto">
                      {addressSuggestions.map((s) => (
                        <button
                          key={s}
                          type="button"
                          className="w-full text-left px-3 py-2 text-sm hover:bg-gray-50"
                          onMouseDown={(e) => { e.preventDefault(); setBlok(s); setAddressSuggestOpen(false); }}
                        >
                          {s}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
                <div>
                  <Label className="text-xs text-gray-500">{isBg ? "Вход" : "Entrance"}</Label>
                  <Input
                    value={vhod}
                    onChange={e => setVhod(normalizeEntrance(e.target.value))}
                    placeholder={isBg ? "В (или 1=А, 2=Б...)" : "B (or 1=A, 2=B...)"}
                    required
                    className={`rounded-xl mt-1 ${district && blok && normalizedVhod && entranceCheck?.approved ? "border-green-400" : ""}`}
                  />
                  {district && blok && normalizedVhod && entranceCheck?.approved && (
                    <p className="text-xs text-green-600 mt-1 flex items-center gap-1">
                      <CheckCircle2 className="w-3 h-3" />
                      {isBg ? "Достъпът е осигурен" : "Access confirmed"}
                    </p>
                  )}
                </div>
                <div>
                  <Label className="text-xs text-gray-500">{isBg ? "Етаж" : "Floor"}</Label>
                  <Input value={etaj} onChange={e => setEtaj(e.target.value)} placeholder="5" required className="rounded-xl mt-1" />
                </div>
                <div>
                  <Label className="text-xs text-gray-500">{isBg ? "Апартамент" : "Apartment"}</Label>
                  <Input value={apartament} onChange={e => setApartament(e.target.value)} placeholder="23" required className="rounded-xl mt-1" />
                </div>
              </div>
            </div>

            {/* Вход без постоянен достъп */}
            {(selectedType === "standard" || selectedType === "recycling") && district && blok && normalizedVhod && entranceCheck && !entranceCheck.approved && (
              entranceCheck.onDemandAllowed ? (
                <div className="rounded-2xl border border-amber-300 bg-amber-50 p-4 space-y-3">
                  <p className="text-sm font-semibold text-amber-900">
                    {isBg ? "🔔 Нямаме постоянен достъп до този вход" : "🔔 We don't have permanent access to this entrance"}
                  </p>
                  <p className="text-sm text-amber-900">
                    {isBg
                      ? "Можете да поръчате с присъствие: когато работникът е пред входа, ще получите известие и обаждане, а Вие отваряте входната врата."
                      : "You can order with presence: when the worker is at the entrance, you'll get a notification and a call, and you open the door."}
                  </p>
                  <label className="flex items-start gap-2 text-sm text-amber-900 cursor-pointer">
                    <input
                      type="checkbox"
                      className="mt-1 w-4 h-4"
                      checked={onDemandAgreed}
                      onChange={e => setOnDemandAgreed(e.target.checked)}
                    />
                    <span>
                                            {(() => {
                        const h = new Date().getHours();
                        const when = h >= 8 && h < 18
                          ? (isBg ? "днес между 18:00 и 22:00" : "today between 18:00 and 22:00")
                          : h >= 18
                            ? (isBg ? "утре между 08:00 и 12:00" : "tomorrow between 08:00 and 12:00")
                            : (isBg ? "днес между 08:00 и 12:00" : "today between 08:00 and 12:00");
                        return isBg
                          ? `Ще съм вкъщи ${when} и ще отворя входната врата. Телефонът ми е верен.`
                          : `I'll be home ${when} and will open the entrance door. My phone number is correct.`;
                      })()}
                    </span>
                  </label>
                </div>
              ) : (
                <div className="rounded-2xl border border-gray-200 bg-gray-50 p-4 text-sm text-gray-700">
                  {isBg
                    ? "За този вход все още нямаме осигурен достъп. След като изпратите формата, ще се свържем с Вас, за да го осигурим."
                    : "We don't have access to this entrance yet. After you submit, we'll contact you to arrange it."}
                </div>
              )
            )}

            {/* GPS */}
            <div className="space-y-1.5">
              <Label className="text-sm font-semibold">
                {isBg ? "GPS локация" : "GPS location"}
              </Label>
              <p className="text-xs text-muted-foreground">
                {isBg ? "📍 За по-бърза обработка на заявката, засечете локацията си. Работникът ще може да намери адреса ви по-лесно." : "📍 For faster processing, share your location. This helps the worker find your address more easily."}
              </p>
              <Button
                type="button"
                variant="outline"
                onClick={handleGetGPS}
                disabled={gpsLoading}
                className="w-full rounded-xl"
              >
                {gpsLoading
                  ? <><Loader2 className="w-4 h-4 mr-2 animate-spin" />{isBg ? "Засичане..." : "Locating..."}</>
                  : gpsLat
                  ? <><Navigation className="w-4 h-4 mr-2 text-primary" />{gpsLat.toFixed(5)}, {gpsLng?.toFixed(5)}</>
                  : <><MapPin className="w-4 h-4 mr-2" />{isBg ? "Засечи моята локация" : "Get my location"}</>}
              </Button>
            </div>

            {/* Contact */}
            <div className="space-y-1.5">
              <Label className="text-sm font-semibold">
                {isBg ? "Контакт (телефон или имейл) *" : "Contact (phone or email) *"}
              </Label>
              <Input value={contactPhone} onChange={e => setContactPhone(e.target.value)} placeholder={isBg ? "Телефон" : "Phone"} className="rounded-xl" />
              <Input value={contactEmail} onChange={e => setContactEmail(e.target.value)} placeholder={isBg ? "Имейл" : "Email"} type="email" className="rounded-xl" />
            </div>

                        {(selectedType === "standard" || selectedType === "recycling") && (
              <div className="flex items-center gap-2 rounded-xl bg-blue-50 border border-blue-100 px-3 py-2 text-sm text-blue-800">
                <span>🕒</span>
                <span>
                  {isBg
                    ? <>Ако подадете заявката сега, очаквайте посещение <b>{getVisitWindowText(isBg)}</b>.</>
                    : <>If you submit now, expect a visit <b>{getVisitWindowText(isBg)}</b>.</>}
                </span>
              </div>
            )}
            <Button
              type="submit"
              disabled={createRequest.isPending}
              className="w-full rounded-2xl h-12 text-base font-semibold bg-primary hover:bg-primary/90"
            >
              {createRequest.isPending
                ? <><Loader2 className="w-5 h-5 mr-2 animate-spin" />{isBg ? "Изпращане..." : "Submitting..."}</>
                : ((selectedType === "standard" || selectedType === "recycling") && entranceCheck && !entranceCheck.approved && entranceCheck.onDemandAllowed
                    ? (isBg ? "Подай заявка с присъствие" : "Submit request with presence")
                    : (isBg ? "Подай заявка" : "Submit Request"))}
            </Button>
          </form>
          </div>
        )}

        {/* Step: Success */}
        {step === "success" && (
          <div className="text-center py-10">
            <div className="w-20 h-20 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-4">
              <CheckCircle2 className="w-10 h-10 text-green-600" />
            </div>
            <h2 className="text-2xl font-bold text-gray-900 mb-2">
              {isBg ? "Заявката е подадена!" : "Request submitted!"}
            </h2>
            <p className="text-gray-500 mb-8">
              {isBg ? "Работник ще се свърже с вас скоро." : "A worker will contact you soon."}
            </p>

            {/* Save address prompt */}
            {showSaveAddress && (
              <div className="bg-green-50 border border-green-200 rounded-2xl p-4 mb-6 text-left">
                <p className="text-sm font-semibold text-green-800 mb-1">
                  {isBg ? "Запазване на адрес" : "Save address"}
                </p>
                <p className="text-sm text-green-700 mb-3">
                  {profile?.addressBlok
                    ? (isBg
                      ? "Искате ли да замените стария адрес с новия?"
                      : "Would you like to replace your saved address with the new one?")
                    : (isBg
                      ? "Искате ли да запазите този адрес за следващ път?"
                      : "Would you like to save this address for next time?")}
                </p>
                <div className="flex gap-2">
                  <Button
                    size="sm"
                    className="rounded-xl bg-green-600 hover:bg-green-700 text-white flex-1"
                    onClick={async () => {
                      try {
                        await updateProfile.mutateAsync({
                          addressCity: citiesData?.find((c) => c.id === selectedCityId)?.name,
                          addressKvartal: district,
                          addressBlok: blok,
                          addressVhod: vhod,
                          addressEtaj: etaj,
                          addressApartament: apartament,
                        });
                        toast.success(isBg ? "Адресът е запазен в профила ви" : "Address saved to your profile");
                      } catch {
                        toast.error(isBg ? "Грешка при запазване" : "Error saving address");
                      } finally {
                        setShowSaveAddress(false);
                      }
                    }}
                    disabled={updateProfile.isPending}
                  >
                    {isBg ? "Да" : "Yes"}
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    className="rounded-xl flex-1"
                    onClick={() => setShowSaveAddress(false)}
                  >
                    {isBg ? "Не" : "No"}
                  </Button>
                </div>
              </div>
            )}

            <div className="flex flex-col gap-3">
              <Button onClick={() => navigate("/my-requests")} className="rounded-2xl bg-primary hover:bg-primary/90">
                {isBg ? "Моите заявки" : "My Requests"}
              </Button>
              <Button variant="outline" onClick={() => navigate("/")} className="rounded-2xl">
                {isBg ? "Нова заявка" : "New Request"}
              </Button>
              <Button variant="ghost" onClick={() => navigate("/")} className="rounded-2xl">
                {isBg ? "Начало" : "Home"}
              </Button>
            </div>
          </div>
        )}
      </div>
    </MainLayout>
  );
}