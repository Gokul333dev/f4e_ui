import * as Location from 'expo-location';
import { router } from 'expo-router';
import React, { useCallback, useEffect, useState } from 'react';
import {
  BackHandler,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

/* ------------------------------------------------------------------ */
/* THEME (matched to the Home screen)                                  */
/* ------------------------------------------------------------------ */

const NAVY = '#151F52';
const TINT = '#F0F2FA'; // selected / highlight fill
const SURFACE = '#F7F8FC'; // quiet secondary surface
const BORDER = '#EAECF2';
const WHITE = '#FFFFFF';
const BG = '#FFFFFF';
const MUTED = '#7B8197';
const DARK = '#171B35';
const DISABLED = '#C5C9D8';

// The request flow is a full-screen page: the floating tab bar is hidden by
// `AppTabs` while this route is active, so no tab-bar clearance is reserved here.
const SCREEN_BOTTOM_GAP = 12;

/* ------------------------------------------------------------------ */
/* DATA                                                                */
/* ------------------------------------------------------------------ */

const STEPS = ['Device', 'Issue', 'Schedule', 'Review'];

const BRANDS = [
  'Apple', 'Dell', 'HP',
  'Lenovo', 'ASUS', 'Acer',
  'MSI', 'Samsung', 'LG',
  'Razer', 'Microsoft', 'Other',
];

const MODELS: Record<string, string[]> = {
  Dell: ['Inspiron Series', 'Vostro Series', 'Latitude Series', 'XPS Series', 'Alienware Series'],
  Apple: ['MacBook Air', 'MacBook Pro 13"', 'MacBook Pro 14"', 'MacBook Pro 16"'],
  HP: ['Pavilion Series', 'Envy Series', 'Spectre Series', 'Omen Series', 'ProBook Series'],
  Lenovo: ['IdeaPad Series', 'ThinkPad Series', 'Legion Series', 'Yoga Series'],
  ASUS: ['VivoBook Series', 'ZenBook Series', 'ROG Series', 'TUF Gaming Series'],
  Acer: ['Aspire Series', 'Swift Series', 'Nitro Series', 'Predator Series'],
  MSI: ['Modern Series', 'Katana Series', 'Raider Series', 'Stealth Series'],
  Samsung: ['Galaxy Book Series', 'Galaxy Book Pro'],
  LG: ['Gram Series', 'Ultra PC Series'],
  Razer: ['Blade 14', 'Blade 15', 'Blade 17'],
  Microsoft: ['Surface Laptop', 'Surface Book', 'Surface Pro'],
};

const ISSUES = [
  { name: 'Display', icon: '🖥️', min: 4999, max: 7999, specifics: ['Screen not turning on', 'Display flickering', 'Cracked screen', 'Lines on screen'] },
  { name: 'Battery', icon: '🔋', min: 2499, max: 3999, specifics: ['Not charging', 'Drains quickly', 'Swollen battery', 'Random shutdowns'] },
  { name: 'Keyboard', icon: '⌨️', min: 1999, max: 3499, specifics: ['Keys not working', 'Keys stuck', 'Backlight issue', 'Liquid spill'] },
  { name: 'Connectivity', icon: '📶', min: 1499, max: 2999, specifics: ['Wi-Fi not working', 'Bluetooth issue', 'USB ports dead', 'No sound'] },
  { name: 'Performance', icon: '⚡', min: 1799, max: 3499, specifics: ['Very slow', 'Overheating', 'Frequent crashes', 'Fan noise'] },
  { name: 'Other', icon: '🧰', min: 999, max: 4999, specifics: ['Something else'] },
];

const SERVICES = [
  { name: 'Pickup & Drop', label: 'Pickup & Drop', icon: '🚚', description: 'We come to you' },
  { name: 'Visit Shop', label: 'Visit Shop', icon: '🏪', description: 'Bring it to us' },
  { name: 'Onsite', label: 'Onsite Repair', icon: '🛠️', description: 'We visit you' },
];

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

const startOfDay = (date: Date) => {
  const value = new Date(date);
  value.setHours(0, 0, 0, 0);
  return value;
};

const addDays = (date: Date, days: number) => {
  const value = startOfDay(date);
  value.setDate(value.getDate() + days);
  return value;
};

const sameDay = (a: Date, b: Date) =>
  a.getFullYear() === b.getFullYear() &&
  a.getMonth() === b.getMonth() &&
  a.getDate() === b.getDate();

const formatBookingDate = (date: Date) =>
  `${WEEKDAYS[date.getDay()]}, ${date.getDate()} ${MONTHS[date.getMonth()]}`;

const CALENDAR_DAYS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
const TIME_SLOTS = [
  '9:00 AM – 12:00 PM',
  '12:00 PM – 3:00 PM',
  '3:00 PM – 6:00 PM',
  '6:00 PM – 9:00 PM',
  '9:00 PM – 11:00 PM',
];

const formatPrice = (n: number) =>
  '₹' + String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ',');

/* ------------------------------------------------------------------ */
/* SMALL COMPONENTS (defined outside so inputs never remount)          */
/* ------------------------------------------------------------------ */

/**
 * Equal-width grid built from rows of flex:1 cells.
 * (Percentage widths + gap can overflow by a fraction of a pixel and wrap a column.)
 */
function Grid<T>({
  items,
  columns,
  gap = 10,
  renderItem,
}: {
  items: T[];
  columns: number;
  gap?: number;
  renderItem: (item: T) => React.ReactNode;
}) {
  const rows: T[][] = [];
  for (let i = 0; i < items.length; i += columns) rows.push(items.slice(i, i + columns));

  return (
    <View style={{ gap }}>
      {rows.map((row, r) => (
        <View key={r} style={{ flexDirection: 'row', gap }}>
          {row.map((item, c) => (
            <View key={c} style={{ flex: 1 }}>
              {renderItem(item)}
            </View>
          ))}
          {Array.from({ length: columns - row.length }).map((_, k) => (
            <View key={`spacer-${k}`} style={{ flex: 1 }} />
          ))}
        </View>
      ))}
    </View>
  );
}

type SelectionCardProps = {
  title: string;
  selected: boolean;
  onPress: () => void;
  subtitle?: string;
  icon?: string;
  style?: any;
};

function SelectionCard({ title, selected, onPress, subtitle, icon, style }: SelectionCardProps) {
  const horizontal = style === styles.serviceCard;
  return (
    <Pressable
      onPress={onPress}
      style={[styles.selectionCard, selected && styles.selectedCard, style]}
    >
      {icon ? (
        <View style={[styles.iconTile, horizontal && styles.serviceIconTile]}>
          <Text style={styles.selectionIcon}>{icon}</Text>
        </View>
      ) : null}

      <View style={[styles.selectionCopy, horizontal && styles.serviceCopy]}>
        <Text style={[styles.selectionTitle, selected && styles.selectionTitleSelected]}>
          {title}
        </Text>
        {subtitle ? <Text style={styles.selectionSubtitle}>{subtitle}</Text> : null}
      </View>
    </Pressable>
  );
}

function Chip({
  label,
  selected,
  onPress,
  fill,
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
  fill?: boolean;
}) {
  return (
    <Pressable
      onPress={onPress}
      style={[styles.chip, fill && styles.chipFill, selected && styles.chipActive]}
    >
      <Text style={[styles.chipText, selected && styles.chipTextActive]}>{label}</Text>
    </Pressable>
  );
}

/* ------------------------------------------------------------------ */
/* SCREEN                                                              */
/* ------------------------------------------------------------------ */

export default function NewRequestScreen() {
  const insets = useSafeAreaInsets();
  const [step, setStep] = useState(1);
  const [submitted, setSubmitted] = useState(false);
  const [requestId, setRequestId] = useState('');
  const [keyboardOpen, setKeyboardOpen] = useState(false);

  // Step 1 - device
  const [brand, setBrand] = useState('Dell');
  const [model, setModel] = useState('Inspiron Series');
  const [unknownModel, setUnknownModel] = useState(false);

  // Step 2 - issue
  const [unknownIssue, setUnknownIssue] = useState(false);
  const [issue, setIssue] = useState('Display');
  const [specificIssue, setSpecificIssue] = useState('Screen not turning on');
  const [description, setDescription] = useState('');
  const [photos, setPhotos] = useState(0);

  // Step 3 - service & schedule
  const [service, setService] = useState('Pickup & Drop');
  const [addressType, setAddressType] = useState<'Home' | 'Work' | 'Other'>('Home');
  const [locationQuery, setLocationQuery] = useState('');
  const [locationStatus, setLocationStatus] = useState('');
  const [locating, setLocating] = useState(false);
  const [addressDetails, setAddressDetails] = useState({
    house: '',
    building: '',
    street: '',
    locality: '',
    landmark: '',
    pincode: '',
    city: 'Chennai',
    state: 'Tamil Nadu',
  });
  const [selectedDateOption, setSelectedDateOption] = useState<'Today' | 'Tomorrow' | 'Custom date'>('Tomorrow');
  const [selectedDate, setSelectedDate] = useState(() => addDays(new Date(), 1));
  const [calendarOpen, setCalendarOpen] = useState(false);
  const [selectedTime, setSelectedTime] = useState(TIME_SLOTS[0]);

  // Step 4 - contact
  const [forSomeoneElse, setForSomeoneElse] = useState(false);
  const [customerName, setCustomerName] = useState('');
  const [phone, setPhone] = useState('');

  /* ---------- keyboard: drop the tab-bar clearance while typing ---------- */

  useEffect(() => {
    const showEvt = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    const hideEvt = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';
    const show = Keyboard.addListener(showEvt, () => setKeyboardOpen(true));
    const hide = Keyboard.addListener(hideEvt, () => setKeyboardOpen(false));
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);

  /* ---------- derived values ---------- */

  const currentIssue = ISSUES.find((i) => i.name === issue) || ISSUES[0];
  const currentService = SERVICES.find((s) => s.name === service) || SERVICES[0];
  const deviceName = `${brand} ${unknownModel || !model.trim() ? 'Laptop' : model}`;
  const dateInfo = formatBookingDate(selectedDate);
  const calendarStart = startOfDay(new Date());
  const calendarOffset = calendarStart.getDay();
  const calendarCells: (Date | null)[] = [
    ...Array.from({ length: calendarOffset }, () => null),
    ...Array.from({ length: 31 }, (_, index) => addDays(calendarStart, index)),
  ];
  while (calendarCells.length % 7 !== 0) calendarCells.push(null);
  const calendarMonthLabel = `${MONTHS[selectedDate.getMonth()]} ${selectedDate.getFullYear()}`;
  const needsAddress = service !== 'Visit Shop';
  const formattedAddress = [
    addressDetails.house, addressDetails.building, addressDetails.street,
    addressDetails.locality, addressDetails.landmark ? `Near ${addressDetails.landmark}` : '',
    `${addressDetails.city}${addressDetails.pincode ? ` - ${addressDetails.pincode}` : ''}`,
    addressDetails.state,
  ].filter(Boolean).join(', ');
  const placeText = needsAddress ? `${addressType} · ${formattedAddress}` : 'Chennai Service Centre, T. Nagar';
  const addressValid = Boolean(
    addressDetails.house.trim() && addressDetails.street.trim() &&
    addressDetails.locality.trim() && /^\d{6}$/.test(addressDetails.pincode.trim()) &&
    addressDetails.city.trim() && addressDetails.state.trim()
  );

  const applyGeocodedAddress = (place: Location.LocationGeocodedAddress) => {
    setAddressDetails((prev) => ({
      ...prev,
      street: place.street || place.name || prev.street,
      locality: place.district || place.subregion || place.city || prev.locality,
      pincode: place.postalCode || prev.pincode,
      city: place.city || place.subregion || prev.city,
      state: place.region || prev.state,
    }));
  };

  const useCurrentLocation = async () => {
    try {
      setLocating(true);
      setLocationStatus('');
      const permission = await Location.requestForegroundPermissionsAsync();
      if (permission.status !== 'granted') {
        setLocationStatus('Location permission was not granted. Enter your address manually.');
        return;
      }
      const current = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
      const results = await Location.reverseGeocodeAsync({
        latitude: current.coords.latitude,
        longitude: current.coords.longitude,
      });
      if (results[0]) {
        applyGeocodedAddress(results[0]);
        setLocationQuery([
          results[0].name, results[0].street, results[0].district,
          results[0].city, results[0].region, results[0].postalCode,
        ].filter(Boolean).join(', '));
        setLocationStatus('Location found. Add your house or flat number to complete the address.');
      } else {
        setLocationStatus('Could not identify this location. Please enter your address manually.');
      }
    } catch {
      setLocationStatus('Unable to get your location right now. Please enter it manually.');
    } finally {
      setLocating(false);
    }
  };

  const searchForLocation = async () => {
    const query = locationQuery.trim();
    if (!query) return;
    try {
      setLocating(true);
      setLocationStatus('');
      const results = await Location.geocodeAsync(query);
      if (!results.length) {
        setLocationStatus('No matching location found. Try a nearby street or landmark.');
        return;
      }
      const places = await Location.reverseGeocodeAsync({
        latitude: results[0].latitude,
        longitude: results[0].longitude,
      });
      if (places[0]) {
        applyGeocodedAddress(places[0]);
        setLocationStatus('Location added. Complete the remaining address details below.');
      } else {
        setLocationStatus('Location found, but address details could not be filled. Please enter them manually.');
      }
    } catch {
      setLocationStatus('Could not search this location. Please try again or enter it manually.');
    } finally {
      setLocating(false);
    }
  };
  const issueText = unknownIssue ? 'Needs technician diagnosis' : `${issue} • ${specificIssue}`;

  const phoneValid = phone.replace(/\D/g, '').length >= 10;

  const canContinue =
    step === 1
      ? unknownModel || model.trim().length > 0
      : step === 3
      ? !needsAddress || addressValid
      : step === 4
      ? customerName.trim().length > 0 && phoneValid
      : true;

  const footerBottom = keyboardOpen ? SCREEN_BOTTOM_GAP : insets.bottom + SCREEN_BOTTOM_GAP;

  /* ---------- navigation ---------- */

  const resetFlow = useCallback(() => {
    setSubmitted(false);
    setStep(1);
    setDescription('');
    setPhotos(0);
    setCustomerName('');
    setPhone('');
    setForSomeoneElse(false);
  }, []);

  /** Leaves the flow and returns to the tab that opened it. */
  const exitFlow = useCallback(() => {
    if (router.canGoBack()) router.back();
    else router.replace('/');
  }, []);

  // Android hardware back steps through the flow instead of popping the screen.
  useEffect(() => {
    if (Platform.OS !== 'android') return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (submitted) {
        resetFlow();
        return false;
      }
      if (step > 1) {
        setStep(step - 1);
        return true;
      }
      return false;
    });
    return () => sub.remove();
  }, [step, submitted, resetFlow]);

  const nextStep = () => {
    if (!canContinue) return;
    if (step < 4) {
      setStep(step + 1);
    } else {
      setRequestId(`REQ-${Math.floor(10000 + Math.random() * 90000)}`);
      setSubmitted(true);
    }
  };

  const goBack = () => {
    if (step > 1) setStep(step - 1);
    else exitFlow();
  };

  /* ---------- shared render helpers ---------- */

  const renderDeviceStrip = () => (
    <View style={styles.deviceStrip}>
      <View style={styles.deviceStripIcon}>
        <Text style={{ fontSize: 15 }}>💻</Text>
      </View>
      <Text style={styles.deviceStripText} numberOfLines={1}>
        {deviceName}
      </Text>
      <Pressable onPress={() => setStep(1)} hitSlop={8}>
        <Text style={styles.editText}>Change</Text>
      </Pressable>
    </View>
  );

  const renderEstimateCard = () => (
    <View style={styles.estimateCard}>
      <View style={{ flex: 1 }}>
        <Text style={styles.eyebrow}>ESTIMATED REPAIR COST</Text>
        {unknownIssue ? (
          <Text style={styles.estimateValueSmall}>Assessed after inspection</Text>
        ) : (
          <Text style={styles.estimateValue}>
            {formatPrice(currentIssue.min)} – {formatPrice(currentIssue.max)}
          </Text>
        )}
      </View>
      <Text style={styles.estimateNote}>Final price{'\n'}confirmed after{'\n'}inspection</Text>
    </View>
  );

  /* ---------- STEP 1 : DEVICE ---------- */

  const renderDeviceStep = () => (
    <>
      <View style={styles.section}>
        <Text style={styles.fieldLabel}>Brand</Text>

        <Grid
          items={BRANDS}
          columns={3}
          renderItem={(item) => (
            <SelectionCard
              title={item}
              selected={brand === item}
              onPress={() => {
                setBrand(item);
                const list = MODELS[item];
                setModel(list ? list[0] : '');
                setUnknownModel(false);
              }}
              style={styles.brandCard}
            />
          )}
        />
      </View>

      <View style={styles.section}>
        <Text style={styles.fieldLabel}>Model</Text>

        <View style={[styles.modelInput, unknownModel && { opacity: 0.5 }]}>
          <Text style={styles.modelInputIcon}>⌕</Text>
          <TextInput
            value={unknownModel ? '' : model}
            editable={!unknownModel}
            onChangeText={(value) => {
              setModel(value);
              setUnknownModel(false);
            }}
            placeholder="Search or type your laptop model"
            placeholderTextColor={MUTED}
            style={styles.modelTextInput}
          />
        </View>

        {MODELS[brand] && !unknownModel && (
          <View style={styles.chipWrap}>
            {MODELS[brand].map((item) => (
              <Chip
                key={item}
                label={item}
                selected={model === item}
                onPress={() => setModel(item)}
              />
            ))}
          </View>
        )}

        <Pressable
          onPress={() => setUnknownModel(!unknownModel)}
          style={[styles.unknownOption, unknownModel && styles.unknownOptionActive]}
        >
          <View style={styles.unknownIconWrap}>
            <Text style={styles.unknownIcon}>?</Text>
          </View>
          <Text style={styles.unknownText}>{"I don't know my model"}</Text>
          <View style={[styles.checkbox, unknownModel && styles.checkboxActive]}>
            {unknownModel && <Text style={styles.checkmark}>✓</Text>}
          </View>
        </Pressable>
      </View>
    </>
  );

  /* ---------- STEP 2 : ISSUE ---------- */

  const renderIssueStep = () => (
    <>
      {renderDeviceStrip()}

      <View style={styles.section}>
        <Text style={styles.fieldLabel}>{"Do you know what's wrong?"}</Text>

        <View style={styles.twoColumn}>
          <Pressable
            onPress={() => setUnknownIssue(false)}
            style={[styles.choiceButton, !unknownIssue && styles.choiceActive]}
          >
            <Text style={[styles.choiceText, !unknownIssue && styles.choiceTextActive]}>
              Yes, I know
            </Text>
          </Pressable>

          <Pressable
            onPress={() => setUnknownIssue(true)}
            style={[styles.choiceButton, unknownIssue && styles.choiceActive]}
          >
            <Text style={[styles.choiceText, unknownIssue && styles.choiceTextActive]}>
              Not sure
            </Text>
          </Pressable>
        </View>
      </View>

      {!unknownIssue && (
        <>
          <View style={styles.section}>
            <Text style={styles.fieldLabel}>Problem category</Text>

            <Grid
              items={ISSUES}
              columns={2}
              renderItem={(item) => (
                <SelectionCard
                  title={item.name}
                  icon={item.icon}
                  selected={issue === item.name}
                  onPress={() => {
                    setIssue(item.name);
                    setSpecificIssue(item.specifics[0]);
                  }}
                  style={styles.issueCard}
                />
              )}
            />
          </View>

          <View style={styles.section}>
            <Text style={styles.fieldLabel}>What exactly is happening?</Text>
            <View style={styles.chipWrap}>
              {currentIssue.specifics.map((item) => (
                <Chip
                  key={item}
                  label={item}
                  selected={specificIssue === item}
                  onPress={() => setSpecificIssue(item)}
                />
              ))}
            </View>
          </View>
        </>
      )}

      <View style={styles.section}>
        <Text style={styles.fieldLabel}>
          Additional details <Text style={styles.optional}>(optional)</Text>
        </Text>

        <TextInput
          value={description}
          onChangeText={setDescription}
          placeholder={
            unknownIssue
              ? 'Tell us what you are noticing, when it started, etc.'
              : 'Describe the issue, when it started, what happened, etc.'
          }
          placeholderTextColor={MUTED}
          multiline
          textAlignVertical="top"
          style={styles.descriptionInput}
        />

        <Pressable
          style={styles.uploadButton}
          onPress={() => setPhotos((p) => (p >= 5 ? 0 : p + 1))}
        >
          <View style={styles.uploadIconWrap}>
            <Text style={styles.uploadIcon}>📷</Text>
          </View>
          <Text style={styles.uploadText}>
            Add photos <Text style={styles.optional}>(optional)</Text>
          </Text>
          <Text style={styles.photoCount}>{photos}/5</Text>
        </Pressable>
      </View>

      {renderEstimateCard()}
    </>
  );

  /* ---------- STEP 3 : SERVICE & SCHEDULE ---------- */

  const renderScheduleStep = () => (
    <>
      <View style={styles.section}>
        <Text style={styles.fieldLabel}>How would you like the repair?</Text>
        <Grid
          items={SERVICES}
          columns={3}
          gap={8}
          renderItem={(item) => (
            <SelectionCard
              title={item.label}
              icon={item.icon}
              subtitle={item.description}
              selected={service === item.name}
              onPress={() => setService(item.name)}
              style={styles.serviceCard}
            />
          )}
        />
      </View>

      {needsAddress && (
        <View style={styles.section}>
          <View style={styles.addressTypeRow}>
            {(['Home', 'Work', 'Other'] as const).map((type) => (
              <Pressable
                key={type}
                onPress={() => setAddressType(type)}
                style={[styles.addressTypeChip, addressType === type && styles.addressTypeChipActive]}
              >
                <Text style={[styles.addressTypeText, addressType === type && styles.addressTypeTextActive]}>{type}</Text>
              </Pressable>
            ))}
          </View>

          <View style={styles.locationPicker}>
            <View style={styles.locationPickerTop}>
              <View style={styles.locationPin}>
                <Text style={styles.locationPinText}>⌖</Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.locationPickerTitle}>Find your location</Text>
                <Text style={styles.locationPickerSubtitle}>Search an area, street or nearby landmark</Text>
              </View>
              <Pressable
                onPress={useCurrentLocation}
                disabled={locating}
                style={styles.currentLocationButton}
              >
                <Text style={styles.currentLocationText}>{locating ? 'Locating…' : 'Use current'}</Text>
              </Pressable>
            </View>
            <View style={styles.locationSearchRow}>
              <TextInput
                value={locationQuery}
                onChangeText={setLocationQuery}
                onSubmitEditing={searchForLocation}
                returnKeyType="search"
                placeholder="e.g. Anna Nagar, Chennai"
                placeholderTextColor={MUTED}
                style={styles.locationSearchInput}
              />
              <Pressable
                onPress={searchForLocation}
                disabled={locating || !locationQuery.trim()}
                style={[styles.locationSearchButton, (locating || !locationQuery.trim()) && { opacity: 0.45 }]}
              >
                <Text style={styles.locationSearchButtonText}>Search</Text>
              </Pressable>
            </View>
            {!!locationStatus && <Text style={styles.locationStatus}>{locationStatus}</Text>}
          </View>

          <Text style={styles.addressGroupLabel}>ADDRESS DETAILS</Text>
          <View style={styles.addressFieldGroup}>
            <View style={styles.addressField}>
              <Text style={styles.addressFieldLabel}>House / Flat / Door no. *</Text>
              <TextInput
                value={addressDetails.house}
                onChangeText={(value) => setAddressDetails((prev) => ({ ...prev, house: value }))}
                placeholder="e.g. No. 12, Flat 3B"
                placeholderTextColor={MUTED}
                style={styles.addressTextInput}
              />
            </View>
            <View style={styles.addressField}>
              <Text style={styles.addressFieldLabel}>Apartment / Building</Text>
              <TextInput
                value={addressDetails.building}
                onChangeText={(value) => setAddressDetails((prev) => ({ ...prev, building: value }))}
                placeholder="Building or apartment name"
                placeholderTextColor={MUTED}
                style={styles.addressTextInput}
              />
            </View>
            <View style={styles.addressField}>
              <Text style={styles.addressFieldLabel}>Street / Road *</Text>
              <TextInput
                value={addressDetails.street}
                onChangeText={(value) => setAddressDetails((prev) => ({ ...prev, street: value }))}
                placeholder="Street name"
                placeholderTextColor={MUTED}
                style={styles.addressTextInput}
              />
            </View>
            <View style={styles.addressField}>
              <Text style={styles.addressFieldLabel}>Area / Locality *</Text>
              <TextInput
                value={addressDetails.locality}
                onChangeText={(value) => setAddressDetails((prev) => ({ ...prev, locality: value }))}
                placeholder="e.g. Anna Nagar"
                placeholderTextColor={MUTED}
                style={styles.addressTextInput}
              />
            </View>
            <View style={styles.addressField}>
              <Text style={styles.addressFieldLabel}>Landmark <Text style={styles.optional}>(optional)</Text></Text>
              <TextInput
                value={addressDetails.landmark}
                onChangeText={(value) => setAddressDetails((prev) => ({ ...prev, landmark: value }))}
                placeholder="Nearby landmark"
                placeholderTextColor={MUTED}
                style={styles.addressTextInput}
              />
            </View>
            <View style={styles.addressField}>
              <Text style={styles.addressFieldLabel}>PIN code *</Text>
              <TextInput
                value={addressDetails.pincode}
                onChangeText={(value) => setAddressDetails((prev) => ({ ...prev, pincode: value.replace(/\D/g, '').slice(0, 6) }))}
                placeholder="6-digit PIN"
                placeholderTextColor={MUTED}
                keyboardType="number-pad"
                maxLength={6}
                style={styles.addressTextInput}
              />
            </View>
            <View style={styles.addressField}>
              <Text style={styles.addressFieldLabel}>City *</Text>
              <TextInput
                value={addressDetails.city}
                onChangeText={(value) => setAddressDetails((prev) => ({ ...prev, city: value }))}
                placeholder="City"
                placeholderTextColor={MUTED}
                style={styles.addressTextInput}
              />
            </View>
            <View style={styles.addressField}>
              <Text style={styles.addressFieldLabel}>State *</Text>
              <TextInput
                value={addressDetails.state}
                onChangeText={(value) => setAddressDetails((prev) => ({ ...prev, state: value }))}
                placeholder="State"
                placeholderTextColor={MUTED}
                style={styles.addressTextInput}
              />
            </View>
          </View>
          <Text style={styles.addressValidationHint}>* Required fields. We use these details to locate your doorstep accurately.</Text>
        </View>
      )}

      {!needsAddress && (
        <View style={styles.shopAddressCard}>
          <Text style={styles.shopAddressTitle}>Chennai Service Centre</Text>
          <Text style={styles.addressHint}>T. Nagar, Chennai - 600017</Text>
        </View>
      )}

      <View style={styles.section}>
        <Text style={styles.fieldLabel}>Preferred date</Text>
        <View style={styles.dateOptionRow}>
          {(['Today', 'Tomorrow', 'Custom date'] as const).map((option) => {
            const active = selectedDateOption === option;
            return (
              <Pressable
                key={option}
                onPress={() => {
                  setSelectedDateOption(option);
                  if (option === 'Today') {
                    setSelectedDate(startOfDay(new Date()));
                    setCalendarOpen(false);
                  } else if (option === 'Tomorrow') {
                    setSelectedDate(addDays(new Date(), 1));
                    setCalendarOpen(false);
                  } else {
                    setCalendarOpen(true);
                  }
                }}
                style={[styles.dateOption, active && styles.dateOptionActive]}
              >
                <Text style={[styles.dateOptionText, active && styles.dateOptionTextActive]}>
                  {option}
                </Text>
                {option === 'Custom date' && (
                  <Text style={[styles.dateOptionSubtext, active && styles.dateOptionSubtextActive]}>
                    {selectedDateOption === 'Custom date' ? `${selectedDate.getDate()} ${MONTHS[selectedDate.getMonth()].slice(0, 3)}` : 'Next 30 days'}
                  </Text>
                )}
              </Pressable>
            );
          })}
        </View>

        {calendarOpen && (
          <View style={styles.calendarCard}>
            <View style={styles.calendarHeader}>
              <Text style={styles.calendarMonth}>{calendarMonthLabel}</Text>
              <Text style={styles.calendarRange}>Available for the next 30 days</Text>
            </View>
            <View style={styles.calendarGrid}>
              {CALENDAR_DAYS.map((day, index) => (
                <View key={`weekday-${index}`} style={styles.calendarCell}>
                  <Text style={styles.calendarWeekday}>{day}</Text>
                </View>
              ))}
              {calendarCells.map((date, index) => {
                if (!date) return <View key={`empty-${index}`} style={styles.calendarCell} />;
                const active = sameDay(selectedDate, date);
                const isToday = sameDay(calendarStart, date);
                return (
                  <Pressable
                    key={date.toISOString()}
                    onPress={() => {
                      setSelectedDate(date);
                      setSelectedDateOption('Custom date');
                      setCalendarOpen(false);
                    }}
                    style={[styles.calendarCell, styles.calendarDateCell, active && styles.calendarDateCellActive]}
                  >
                    <Text style={[
                      styles.calendarDateText,
                      active && styles.calendarDateTextActive,
                      isToday && !active && styles.calendarTodayText,
                    ]}>
                      {date.getDate()}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>
        )}
        <Text style={styles.selectedDateSummary}>{dateInfo}</Text>
      </View>

      <View style={styles.section}>
        <Text style={styles.fieldLabel}>Preferred time</Text>
        <Text style={styles.scheduleHint}>Choose a 3-hour service window</Text>
        <Grid
          items={TIME_SLOTS}
          columns={2}
          gap={8}
          renderItem={(item) => (
            <Pressable
              onPress={() => setSelectedTime(item)}
              style={[styles.timeSlot, selectedTime === item && styles.timeSlotActive]}
            >
              <Text style={[styles.timeSlotText, selectedTime === item && styles.timeSlotTextActive]}>
                {item}
              </Text>
              {selectedTime === item && <Text style={styles.timeSlotCheck}>✓</Text>}
            </Pressable>
          )}
        />
      </View>
    </>
  );

  /* ---------- STEP 4 : REVIEW ---------- */

  const reviewRows = [
    { icon: '💻', title: 'Laptop', detail: deviceName, goTo: 1 },
    { icon: '🛠️', title: 'Problem', detail: issueText, goTo: 2 },
    { icon: currentService.icon, title: 'Service', detail: service, goTo: 3 },
    {
      icon: '📅',
      title: 'Schedule',
      detail: `${dateInfo} • ${selectedTime}`,
      goTo: 3,
    },
    {
      icon: '📍',
      title: service === 'Visit Shop' ? 'Service centre' : 'Address',
      detail: placeText,
      goTo: 3,
    },
  ];

  const renderReviewStep = () => (
    <>
      <View style={styles.reviewCard}>
        {reviewRows.map((item, index) => (
          <View
            key={item.title}
            style={[
              styles.reviewRow,
              index === reviewRows.length - 1 && { borderBottomWidth: 0 },
            ]}
          >
            <View style={styles.reviewIconWrap}>
              <Text style={styles.reviewIcon}>{item.icon}</Text>
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.reviewTitle}>{item.title}</Text>
              <Text style={styles.reviewDetail} numberOfLines={2}>
                {item.detail}
              </Text>
            </View>
            <Pressable onPress={() => setStep(item.goTo)} hitSlop={8}>
              <Text style={styles.editText}>Edit</Text>
            </Pressable>
          </View>
        ))}
      </View>

      {renderEstimateCard()}

      <View style={styles.section}>
        <Text style={styles.fieldLabel}>Who is this request for?</Text>

        <View style={styles.twoColumn}>
          <Pressable
            onPress={() => setForSomeoneElse(false)}
            style={[styles.choiceButton, !forSomeoneElse && styles.choiceActive]}
          >
            <Text style={[styles.choiceText, !forSomeoneElse && styles.choiceTextActive]}>
              Myself
            </Text>
          </Pressable>

          <Pressable
            onPress={() => setForSomeoneElse(true)}
            style={[styles.choiceButton, forSomeoneElse && styles.choiceActive]}
          >
            <Text style={[styles.choiceText, forSomeoneElse && styles.choiceTextActive]}>
              Someone else
            </Text>
          </Pressable>
        </View>
      </View>

      <View style={styles.section}>
        <Text style={styles.fieldLabel}>
          {forSomeoneElse ? 'Contact person name' : 'Your name'}
        </Text>
        <TextInput
          value={customerName}
          onChangeText={setCustomerName}
          placeholder="Enter full name"
          placeholderTextColor={MUTED}
          style={styles.textInput}
        />

        <Text style={[styles.fieldLabel, { marginTop: 16 }]}>Phone number</Text>
        <TextInput
          value={phone}
          onChangeText={setPhone}
          placeholder="Enter 10-digit phone number"
          placeholderTextColor={MUTED}
          keyboardType="phone-pad"
          style={styles.textInput}
        />
        <Text style={styles.helperText}>
          Our technician will call this number to confirm the booking.
        </Text>
      </View>
    </>
  );

  /* ---------- CONFIRMATION ---------- */

  if (submitted) {
    return (
      <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right']}>
        <StatusBar barStyle="dark-content" />
        <ScrollView
          contentContainerStyle={[
            styles.successWrap,
            { paddingBottom: insets.bottom + SCREEN_BOTTOM_GAP },
          ]}
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.successCircle}>
            <Text style={styles.successTick}>✓</Text>
          </View>
          <Text style={styles.successTitle}>Request Submitted</Text>
          <Text style={styles.successText}>
            Our team will call you shortly to confirm your {service.toLowerCase()} slot.
          </Text>

          <View style={styles.successCard}>
            <View style={styles.successRow}>
              <Text style={styles.successLabel}>Request ID</Text>
              <Text style={styles.successValue}>{requestId}</Text>
            </View>
            <View style={styles.successRow}>
              <Text style={styles.successLabel}>Laptop</Text>
              <Text style={styles.successValue}>{deviceName}</Text>
            </View>
            <View style={styles.successRow}>
              <Text style={styles.successLabel}>Service</Text>
              <Text style={styles.successValue}>{service}</Text>
            </View>
            <View style={[styles.successRow, { marginBottom: 0 }]}>
              <Text style={styles.successLabel}>Slot</Text>
              <Text style={styles.successValue}>
                {dateInfo} • {selectedTime}
              </Text>
            </View>
          </View>

          <Pressable
            style={[styles.primaryButton, styles.primaryButtonCentered]}
            onPress={() => {
              resetFlow();
              exitFlow();
            }}>
            <Text style={styles.primaryButtonText}>Done</Text>
          </Pressable>
        </ScrollView>
      </SafeAreaView>
    );
  }

  /* ---------- HEADER TEXT ---------- */

  const titles = [
    { title: 'Your laptop', subtitle: 'First, let’s identify your device' },
    { title: "What's happening?", subtitle: 'Tell us a little about the issue' },
    { title: 'Choose a service', subtitle: 'Select a convenient way and time' },
    { title: 'Almost there', subtitle: 'Review the details and add your contact' },
  ];
  const current = titles[step - 1];

  /* ---------- MAIN RENDER ---------- */

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right']}>
      <StatusBar barStyle="dark-content" />

      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        {/* HEADER */}
        <View style={styles.header}>
          <Pressable onPress={goBack} style={styles.headerButton}>
            <Text style={styles.backIcon}>‹</Text>
          </Pressable>

          <Text style={styles.headerTitle}>Book a repair</Text>

          <View style={styles.headerButtonSpacer} />
        </View>

        {/* PROGRESS */}
        <View style={styles.progressBar}>
          {STEPS.map((label, i) => (
            <View
              key={label}
              style={[styles.progressSegment, step > i && styles.progressSegmentActive]}
            />
          ))}
        </View>

        {/* CONTENT */}
        <ScrollView
          style={styles.scrollView}
          contentContainerStyle={styles.content}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          <View style={styles.titleBlock}>
            <Text style={styles.stepEyebrow}>
              STEP {step} OF {STEPS.length} · {STEPS[step - 1].toUpperCase()}
            </Text>
            <Text style={styles.sectionTitle}>{current.title}</Text>
            <Text style={styles.sectionSubtitle}>{current.subtitle}</Text>
          </View>

          {step === 1 && renderDeviceStep()}
          {step === 2 && renderIssueStep()}
          {step === 3 && renderScheduleStep()}
          {step === 4 && renderReviewStep()}
        </ScrollView>

        {/* FOOTER */}
        <View style={[styles.footer, { paddingBottom: footerBottom }]}>
          <Pressable
            style={[styles.primaryButton, !canContinue && styles.primaryButtonDisabled]}
            onPress={nextStep}
            disabled={!canContinue}
          >
            <Text style={styles.primaryButtonText}>
              {step === 4 ? 'Confirm repair request' : step === 1 ? 'Continue to issue' : step === 2 ? 'Choose service' : 'Review request'}
            </Text>
            <View style={styles.primaryArrow}>
              <Text style={[styles.primaryArrowText, !canContinue && { color: DISABLED }]}>
                {step === 4 ? '✓' : '→'}
              </Text>
            </View>
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

/* ------------------------------------------------------------------ */
/* STYLES                                                              */
/* ------------------------------------------------------------------ */

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: BG },
  header: {
    height: 54, paddingHorizontal: 22, flexDirection: 'row', alignItems: 'center',
    justifyContent: 'space-between',
  },
  headerButton: {
    width: 38, height: 38, borderRadius: 19, backgroundColor: SURFACE,
    alignItems: 'center', justifyContent: 'center',
  },
  headerButtonSpacer: { width: 38, height: 38 },
  backIcon: { fontSize: 27, lineHeight: 31, color: DARK, marginTop: -3 },
  headerTitle: { fontSize: 16, fontWeight: '600', color: DARK, letterSpacing: -0.2 },
  progressBar: {
    flexDirection: 'row', gap: 5, paddingHorizontal: 22, marginTop: 7, marginBottom: 2,
  },
  progressSegment: { flex: 1, height: 3, borderRadius: 3, backgroundColor: '#ECEEF4' },
  progressSegmentActive: { backgroundColor: NAVY },
  scrollView: { flex: 1 },
  content: { paddingHorizontal: 22, paddingTop: 25, paddingBottom: 24 },
  titleBlock: { marginBottom: 27 },
  stepEyebrow: {
    fontSize: 10, fontWeight: '700', letterSpacing: 1.15, color: MUTED, marginBottom: 8,
  },
  sectionTitle: { fontSize: 27, fontWeight: '700', color: DARK, letterSpacing: -0.8 },
  sectionSubtitle: { fontSize: 13, color: MUTED, marginTop: 6, lineHeight: 19 },
  section: { marginBottom: 25 },
  fieldLabel: { fontSize: 14, fontWeight: '600', color: DARK, marginBottom: 11 },
  optional: { color: MUTED, fontWeight: '400' },
  deviceStrip: {
    flexDirection: 'row', alignItems: 'center', backgroundColor: SURFACE,
    borderRadius: 13, paddingVertical: 9, paddingHorizontal: 11, gap: 10, marginBottom: 24,
  },
  deviceStripIcon: {
    width: 32, height: 32, borderRadius: 10, backgroundColor: WHITE,
    alignItems: 'center', justifyContent: 'center',
  },
  deviceStripText: { flex: 1, fontSize: 13, fontWeight: '600', color: DARK },
  selectionCard: {
    flexGrow: 1, minHeight: 54, borderWidth: 1, borderColor: BORDER, borderRadius: 13,
    backgroundColor: WHITE, alignItems: 'center', justifyContent: 'center', padding: 9,
  },
  selectedCard: { borderColor: NAVY, backgroundColor: TINT, borderWidth: 1.4 },
  iconTile: {
    width: 34, height: 34, borderRadius: 11, backgroundColor: SURFACE,
    alignItems: 'center', justifyContent: 'center', marginBottom: 7,
  },
  selectionIcon: { fontSize: 18 },
  selectionCopy: { alignItems: 'center' },
  serviceIconTile: { marginBottom: 5, marginRight: 0, width: 29, height: 29, borderRadius: 9 },
  serviceCopy: { alignItems: 'center' },
  selectionTitle: { fontSize: 12, fontWeight: '500', color: DARK, textAlign: 'center' },
  selectionTitleSelected: { color: NAVY, fontWeight: '700' },
  selectionSubtitle: { fontSize: 11, color: MUTED, marginTop: 3, textAlign: 'center' },
  brandCard: { height: 46, minHeight: 46, borderRadius: 12, padding: 6 },
  issueCard: { minHeight: 105, paddingVertical: 13, paddingHorizontal: 8 },
  serviceCard: {
    minHeight: 91, paddingHorizontal: 5, paddingVertical: 9, borderRadius: 12,
  },
  chipWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    borderWidth: 1, borderColor: BORDER, backgroundColor: WHITE, borderRadius: 18,
    paddingVertical: 9, paddingHorizontal: 13,
  },
  chipFill: { alignItems: 'center', paddingHorizontal: 8, minWidth: 96 },
  chipActive: { backgroundColor: TINT, borderColor: NAVY },
  chipText: { fontSize: 12, color: DARK },
  chipTextActive: { color: NAVY, fontWeight: '700' },
  modelInput: {
    height: 50, borderWidth: 1, borderColor: BORDER, backgroundColor: WHITE,
    borderRadius: 13, paddingHorizontal: 15, flexDirection: 'row', alignItems: 'center',
    gap: 10, marginBottom: 12,
  },
  modelInputIcon: { fontSize: 21, color: MUTED },
  modelTextInput: { flex: 1, fontSize: 14, color: DARK },
  unknownOption: {
    marginTop: 14, minHeight: 50, borderRadius: 13, backgroundColor: SURFACE,
    borderWidth: 1, borderColor: BORDER, flexDirection: 'row', alignItems: 'center',
    paddingHorizontal: 12, gap: 11,
  },
  unknownOptionActive: { borderColor: NAVY, backgroundColor: TINT },
  unknownIconWrap: {
    width: 27, height: 27, borderRadius: 9, backgroundColor: WHITE,
    alignItems: 'center', justifyContent: 'center',
  },
  unknownIcon: { fontSize: 14, color: NAVY, fontWeight: '700' },
  unknownText: { flex: 1, fontSize: 13, color: DARK },
  checkbox: {
    width: 20, height: 20, borderRadius: 6, borderWidth: 1.4, borderColor: '#C9CDDA',
    alignItems: 'center', justifyContent: 'center',
  },
  checkboxActive: { backgroundColor: NAVY, borderColor: NAVY },
  checkmark: { color: WHITE, fontSize: 11, fontWeight: '700' },
  twoColumn: { flexDirection: 'row', gap: 9 },
  choiceButton: {
    flex: 1, height: 45, borderRadius: 12, borderWidth: 1, borderColor: BORDER,
    backgroundColor: WHITE, alignItems: 'center', justifyContent: 'center',
  },
  choiceActive: { backgroundColor: TINT, borderColor: NAVY },
  choiceText: { fontSize: 13, color: DARK },
  choiceTextActive: { color: NAVY, fontWeight: '700' },
  estimateCard: {
    flexDirection: 'row', alignItems: 'center', padding: 16, borderRadius: 15,
    backgroundColor: NAVY, marginBottom: 23, gap: 12,
  },
  eyebrow: { fontSize: 9, color: '#BFC7E6', fontWeight: '700', letterSpacing: 1 },
  estimateValue: { fontSize: 21, fontWeight: '700', color: WHITE, marginTop: 6 },
  estimateValueSmall: { fontSize: 15, fontWeight: '700', color: WHITE, marginTop: 6 },
  estimateNote: { fontSize: 10, color: '#D5DAEE', textAlign: 'right', lineHeight: 14 },
  descriptionInput: {
    minHeight: 94, borderWidth: 1, borderColor: BORDER, backgroundColor: WHITE,
    borderRadius: 13, padding: 14, fontSize: 13, color: DARK,
  },
  uploadButton: {
    minHeight: 50, borderWidth: 1, borderColor: BORDER, backgroundColor: SURFACE,
    borderRadius: 13, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 10,
    marginTop: 10, gap: 11,
  },
  uploadIconWrap: {
    width: 32, height: 32, borderRadius: 10, backgroundColor: WHITE,
    alignItems: 'center', justifyContent: 'center',
  },
  uploadIcon: { fontSize: 15 },
  uploadText: { fontSize: 13, color: DARK, flex: 1 },
  photoCount: { color: MUTED, fontSize: 12, marginRight: 5 },
  helperText: { color: MUTED, fontSize: 11, marginTop: 8, marginLeft: 2, lineHeight: 16 },
  locationPicker: { borderWidth: 1, borderColor: BORDER, borderRadius: 13, backgroundColor: SURFACE, padding: 11, marginBottom: 15 },
  locationPickerTop: { flexDirection: 'row', alignItems: 'center', gap: 9, marginBottom: 10 },
  locationPin: { width: 31, height: 31, borderRadius: 10, backgroundColor: WHITE, alignItems: 'center', justifyContent: 'center' },
  locationPinText: { fontSize: 22, lineHeight: 25, color: NAVY },
  locationPickerTitle: { fontSize: 12, fontWeight: '700', color: DARK },
  locationPickerSubtitle: { fontSize: 10, color: MUTED, marginTop: 2 },
  currentLocationButton: { paddingHorizontal: 9, paddingVertical: 7, borderRadius: 9, backgroundColor: TINT },
  currentLocationText: { fontSize: 10, fontWeight: '700', color: NAVY },
  locationSearchRow: { flexDirection: 'row', gap: 7 },
  locationSearchInput: { flex: 1, height: 40, borderWidth: 1, borderColor: BORDER, borderRadius: 9, backgroundColor: WHITE, paddingHorizontal: 11, fontSize: 12, color: DARK },
  locationSearchButton: { minWidth: 66, height: 40, borderRadius: 9, backgroundColor: NAVY, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 10 },
  locationSearchButtonText: { color: WHITE, fontSize: 11, fontWeight: '700' },
  locationStatus: { fontSize: 10, lineHeight: 15, color: MUTED, marginTop: 8 },

  addressHint: { fontSize: 11, color: MUTED, lineHeight: 16, marginTop: -6 },
  addressTypeRow: { flexDirection: 'row', gap: 7, marginTop: 3, marginBottom: 17 },
  addressTypeChip: { paddingHorizontal: 14, paddingVertical: 7, borderRadius: 16, backgroundColor: SURFACE, borderWidth: 1, borderColor: BORDER },
  addressTypeChipActive: { backgroundColor: TINT, borderColor: NAVY },
  addressTypeText: { fontSize: 12, color: MUTED, fontWeight: '500' },
  addressTypeTextActive: { color: NAVY, fontWeight: '700' },
  addressGroupLabel: { fontSize: 9, letterSpacing: 1, fontWeight: '700', color: MUTED, marginBottom: 9 },
  addressFieldGroup: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  addressField: { width: '47%', flexGrow: 0 },
  addressFieldLabel: { fontSize: 11, fontWeight: '600', color: DARK, marginBottom: 6 },
  addressTextInput: { height: 43, borderWidth: 1, borderColor: BORDER, backgroundColor: WHITE, borderRadius: 10, paddingHorizontal: 11, fontSize: 12, color: DARK },
  addressValidationHint: { fontSize: 10, color: MUTED, lineHeight: 15, marginTop: 10 },
  shopAddressCard: { padding: 13, borderRadius: 12, backgroundColor: SURFACE, borderWidth: 1, borderColor: BORDER, marginBottom: 20 },
  shopAddressTitle: { fontSize: 13, fontWeight: '600', color: DARK, marginBottom: 9 },
  dateOptionRow: { flexDirection: 'row', gap: 7 },
  dateOption: {
    flex: 1, minHeight: 46, borderRadius: 11, borderWidth: 1,
    borderColor: BORDER, backgroundColor: WHITE, alignItems: 'center',
    justifyContent: 'center', paddingHorizontal: 5, paddingVertical: 7,
  },
  dateOptionActive: { backgroundColor: TINT, borderColor: NAVY },
  dateOptionText: { fontSize: 12, color: MUTED, fontWeight: '600' },
  dateOptionTextActive: { color: NAVY },
  dateOptionSubtext: { fontSize: 9, color: MUTED, marginTop: 2 },
  dateOptionSubtextActive: { color: NAVY },
  calendarCard: { marginTop: 11, padding: 11, borderRadius: 13, borderWidth: 1, borderColor: BORDER, backgroundColor: WHITE },
  calendarHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 },
  calendarMonth: { fontSize: 12, fontWeight: '700', color: DARK },
  calendarRange: { fontSize: 9, color: MUTED },
  calendarGrid: { flexDirection: 'row', flexWrap: 'wrap' },
  calendarCell: { width: '14.2857%', height: 34, alignItems: 'center', justifyContent: 'center' },
  calendarDateCell: { borderRadius: 10 },
  calendarDateCellActive: { backgroundColor: NAVY },
  calendarWeekday: { fontSize: 10, color: MUTED, fontWeight: '600' },
  calendarDateText: { fontSize: 11, color: DARK },
  calendarDateTextActive: { color: WHITE, fontWeight: '700' },
  calendarTodayText: { color: NAVY, fontWeight: '700' },
  selectedDateSummary: { fontSize: 11, color: NAVY, fontWeight: '600', marginTop: 9 },
  scheduleHint: { fontSize: 10, color: MUTED, marginTop: -5, marginBottom: 9 },
  timeSlot: {
    minHeight: 43, paddingHorizontal: 9, paddingVertical: 8, borderRadius: 10,
    borderWidth: 1, borderColor: BORDER, backgroundColor: WHITE,
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
  },
  timeSlotActive: { backgroundColor: TINT, borderColor: NAVY },
  timeSlotText: { fontSize: 10, color: DARK, fontWeight: '500', textAlign: 'center' },
  timeSlotTextActive: { color: NAVY, fontWeight: '700' },
  timeSlotCheck: { color: NAVY, fontSize: 10, fontWeight: '700', marginLeft: 5 },
  reviewCard: {
    borderRadius: 15, borderWidth: 1, borderColor: BORDER, backgroundColor: WHITE,
    paddingHorizontal: 13, marginBottom: 17,
  },
  reviewRow: {
    minHeight: 63, paddingVertical: 9, flexDirection: 'row', alignItems: 'center',
    borderBottomWidth: 1, borderBottomColor: '#EFF0F5', gap: 11,
  },
  reviewIconWrap: {
    width: 32, height: 32, borderRadius: 10, backgroundColor: SURFACE,
    alignItems: 'center', justifyContent: 'center',
  },
  reviewIcon: { fontSize: 14 },
  reviewTitle: { fontSize: 12, fontWeight: '600', color: DARK },
  reviewDetail: { fontSize: 11, color: MUTED, marginTop: 3, lineHeight: 15 },
  editText: { fontSize: 12, color: NAVY, fontWeight: '700' },
  textInput: {
    height: 48, borderWidth: 1, borderColor: BORDER, backgroundColor: WHITE,
    borderRadius: 12, paddingHorizontal: 15, fontSize: 13, color: DARK,
  },
  footer: {
    backgroundColor: BG, paddingHorizontal: 22, paddingTop: 11,
    borderTopWidth: 1, borderTopColor: '#F0F1F5',
  },
  primaryButton: {
    height: 54, paddingLeft: 20, paddingRight: 7, borderRadius: 15,
    backgroundColor: NAVY, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
  },
  primaryButtonDisabled: { backgroundColor: DISABLED },
  primaryButtonCentered: { alignSelf: 'stretch', justifyContent: 'center', paddingHorizontal: 24 },
  primaryButtonText: { color: WHITE, fontSize: 14, fontWeight: '600' },
  primaryArrow: {
    width: 40, height: 40, borderRadius: 12, backgroundColor: WHITE,
    alignItems: 'center', justifyContent: 'center',
  },
  primaryArrowText: { color: NAVY, fontSize: 18, fontWeight: '700' },
  successWrap: {
    flexGrow: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 24,
    paddingTop: 24, gap: 12,
  },
  successCircle: {
    width: 84, height: 84, borderRadius: 42, backgroundColor: TINT,
    alignItems: 'center', justifyContent: 'center', marginBottom: 8,
  },
  successTick: { fontSize: 38, color: NAVY, fontWeight: '700' },
  successTitle: { fontSize: 23, fontWeight: '700', color: DARK, letterSpacing: -0.5 },
  successText: { fontSize: 13, color: MUTED, textAlign: 'center', lineHeight: 20 },
  successCard: {
    alignSelf: 'stretch', backgroundColor: SURFACE, borderWidth: 1, borderColor: BORDER,
    borderRadius: 16, padding: 17, marginTop: 8, marginBottom: 12,
  },
  successRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 13, gap: 12 },
  successLabel: { fontSize: 12, color: MUTED },
  successValue: { flex: 1, textAlign: 'right', fontSize: 13, fontWeight: '600', color: DARK },
});
