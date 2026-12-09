import { Colors } from '@/constants/theme';

export type MapMarker = { id: string; name: string; lat: number; lng: number; score: number | null; color: string };

const PANCEVO = { lat: 44.8708, lng: 20.6403 };

// Google Maps key (Maps JavaScript API). It is public by design: Google only
// accepts it from the websites listed in the key's restrictions. Without a key
// the map falls back to the free OpenStreetMap version below.
export const GOOGLE_MAPS_KEY = process.env.EXPO_PUBLIC_GOOGLE_MAPS_KEY || 'AIzaSyCMPF9k05Y5M4guaYJgJ7ql9lB7Ii6ZTjI';

// Dark Google map in the app's "Neon limeta" colors. Places (cafes,
// restaurants, shops) keep their names visible so the whole city shows up.
const GOOGLE_DARK_STYLE = [
  { elementType: 'geometry', stylers: [{ color: '#121a17' }] },
  { elementType: 'labels.text.fill', stylers: [{ color: '#9DB0A3' }] },
  { elementType: 'labels.text.stroke', stylers: [{ color: '#0C1210' }] },
  { featureType: 'administrative', elementType: 'geometry', stylers: [{ color: '#2a3630' }] },
  { featureType: 'poi', elementType: 'geometry', stylers: [{ color: '#16201C' }] },
  { featureType: 'poi', elementType: 'labels.text.fill', stylers: [{ color: '#C9D6CC' }] },
  { featureType: 'poi.park', elementType: 'geometry', stylers: [{ color: '#142a1c' }] },
  { featureType: 'road', elementType: 'geometry', stylers: [{ color: '#24302b' }] },
  { featureType: 'road', elementType: 'geometry.stroke', stylers: [{ color: '#0C1210' }] },
  { featureType: 'road.highway', elementType: 'geometry', stylers: [{ color: '#33423a' }] },
  { featureType: 'road', elementType: 'labels.text.fill', stylers: [{ color: '#7f9287' }] },
  { featureType: 'transit', elementType: 'geometry', stylers: [{ color: '#1b2622' }] },
  { featureType: 'water', elementType: 'geometry', stylers: [{ color: '#0a1a22' }] },
  { featureType: 'water', elementType: 'labels.text.fill', stylers: [{ color: '#4e6a78' }] },
];

// A self-contained Leaflet page with OpenStreetMap tiles. Tapping a venue
// sends its id back to the app (React Native WebView or the web iframe).
// google: false once this month's free Google map loads are used up (see useGoogleMap).
export function mapHtml(markers: MapMarker[], showMe = true, google = true) {
  if (google && GOOGLE_MAPS_KEY) return googleMapHtml(markers, GOOGLE_MAPS_KEY, showMe);
  return `<!doctype html><html><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1">
<link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css">
<script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
<style>
html,body,#map{height:100%;margin:0;background:${Colors.background}}
.leaflet-tile-pane{filter:invert(1) hue-rotate(180deg) brightness(.85) saturate(.6)}
.pin{display:flex;align-items:center;justify-content:center;border-radius:50%;border:3px solid;background:${Colors.backgroundElement};color:${Colors.text};font:700 12px system-ui,sans-serif}
.leaflet-tooltip{background:${Colors.backgroundElement};color:${Colors.text};border:0;font:600 13px system-ui,sans-serif}
.leaflet-tooltip:before{display:none}
.leaflet-control-attribution{background:#0C1210cc!important;color:${Colors.textSecondary}}
.leaflet-control-attribution a{color:${Colors.textSecondary}}
</style></head><body><div id="map"></div><script>
var markers=${JSON.stringify(markers)};
var map=L.map('map',{zoomControl:false}).setView([${PANCEVO.lat},${PANCEVO.lng}],14);
L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19,attribution:'&copy; OpenStreetMap'}).addTo(map);
function send(id){var m=JSON.stringify({venue:id});if(window.ReactNativeWebView)window.ReactNativeWebView.postMessage(m);else parent.postMessage(m,'*');}
markers.forEach(function(v){
  var hot=v.score!=null&&v.score>=4.2;
  var icon=L.divIcon({className:'',iconSize:[40,40],html:'<div class="pin" style="width:34px;height:34px;border-color:'+v.color+(hot?';box-shadow:0 0 16px '+v.color:'')+'">'+(v.score==null?'–':v.score.toFixed(1))+'</div>'});
  L.marker([v.lat,v.lng],{icon:icon,zIndexOffset:Math.round((v.score||0)*100)}).addTo(map).bindTooltip(v.name,{direction:'top',offset:[0,-18]}).on('click',function(){send(v.id)});
});
if(markers.length>1)map.fitBounds(markers.map(function(v){return[v.lat,v.lng]}),{padding:[50,50],maxZoom:16});
</script></body></html>`;
}

// Same pins on a Google map. Pins are plain HTML (an OverlayView) so they look
// exactly like the OpenStreetMap ones; tapping sends the venue id to the app.
function googleMapHtml(markers: MapMarker[], key: string, showMe: boolean) {
  return `<!doctype html><html><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1">
<style>
html,body,#map{height:100%;margin:0;background:${Colors.background}}
.pin{position:absolute;transform:translate(-50%,-50%);display:flex;align-items:center;justify-content:center;width:34px;height:34px;border-radius:50%;border:3px solid;background:${Colors.backgroundElement};color:${Colors.text};font:700 12px system-ui,sans-serif;cursor:pointer;box-sizing:content-box}
.pin span{position:absolute;bottom:44px;left:50%;transform:translateX(-50%);white-space:nowrap;padding:3px 8px;border-radius:6px;background:${Colors.backgroundElement};font:600 13px system-ui,sans-serif;display:none}
.pin:hover span{display:block}
.me{position:absolute;transform:translate(-50%,-50%);width:16px;height:16px;border-radius:50%;background:#4C8DFF;border:3px solid #fff;box-shadow:0 0 0 8px rgba(76,141,255,.25);pointer-events:none}
.locate{position:absolute;right:14px;bottom:28px;width:44px;height:44px;border-radius:50%;border:0;background:${Colors.backgroundElement};color:${Colors.text};display:flex;align-items:center;justify-content:center;box-shadow:0 2px 8px rgba(0,0,0,.5);cursor:pointer}
</style></head><body><div id="map"></div><script>
var markers=${JSON.stringify(markers)};
var style=${JSON.stringify(GOOGLE_DARK_STYLE)};
function send(id){var m=JSON.stringify({venue:id});if(window.ReactNativeWebView)window.ReactNativeWebView.postMessage(m);else parent.postMessage(m,'*');}
function init(){
  var map=new google.maps.Map(document.getElementById('map'),{center:{lat:${PANCEVO.lat},lng:${PANCEVO.lng}},zoom:14,styles:style,disableDefaultUI:true,gestureHandling:'greedy',backgroundColor:'${Colors.background}'});
  function Pin(v){this.v=v;this.setMap(map);}
  Pin.prototype=new google.maps.OverlayView();
  Pin.prototype.onAdd=function(){
    var v=this.v,d=document.createElement('div'),hot=v.score!=null&&v.score>=4.2;
    d.className='pin';d.style.borderColor=v.color;d.style.zIndex=Math.round((v.score||0)*100);
    if(hot)d.style.boxShadow='0 0 16px '+v.color;
    d.textContent=v.score==null?'\u2013':v.score.toFixed(1);
    var l=document.createElement('span');l.textContent=v.name;d.appendChild(l);
    d.addEventListener('click',function(e){e.stopPropagation();send(v.id);});
    this.d=d;this.getPanes().overlayMouseTarget.appendChild(d);
  };
  Pin.prototype.draw=function(){var p=this.getProjection().fromLatLngToDivPixel(new google.maps.LatLng(this.v.lat,this.v.lng));this.d.style.left=p.x+'px';this.d.style.top=p.y+'px';};
  Pin.prototype.onRemove=function(){this.d.remove();};
  markers.forEach(function(v){new Pin(v);});
  // The visitor's own position: a blue dot, plus a button that centers on it.
  if(${showMe}){
  var me=null,meDot=null;
  function Me(){this.setMap(map);}
  Me.prototype=new google.maps.OverlayView();
  Me.prototype.onAdd=function(){this.d=document.createElement('div');this.d.className='me';this.getPanes().overlayLayer.appendChild(this.d);};
  Me.prototype.draw=function(){if(!me)return;var p=this.getProjection().fromLatLngToDivPixel(new google.maps.LatLng(me.lat,me.lng));this.d.style.left=p.x+'px';this.d.style.top=p.y+'px';};
  Me.prototype.onRemove=function(){this.d.remove();};
  var btn=document.createElement('button');btn.className='locate';btn.setAttribute('aria-label','Moja lokacija');
  btn.innerHTML='<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3"/><circle cx="12" cy="12" r="8"/></svg>';
  var follow=false;
  btn.onclick=function(){follow=true;if(me){map.panTo(me);if(map.getZoom()<15)map.setZoom(15);}};
  document.body.appendChild(btn);
  if(navigator.geolocation)navigator.geolocation.watchPosition(function(pos){
    me={lat:pos.coords.latitude,lng:pos.coords.longitude};
    if(!meDot)meDot=new Me();else meDot.draw();
    if(follow){follow=false;map.panTo(me);if(map.getZoom()<15)map.setZoom(15);}
  },function(){},{enableHighAccuracy:true,maximumAge:30000});
  }
  if(markers.length>1){var b=new google.maps.LatLngBounds();markers.forEach(function(v){b.extend({lat:v.lat,lng:v.lng});});map.fitBounds(b,50);google.maps.event.addListenerOnce(map,'idle',function(){if(map.getZoom()>16)map.setZoom(16);});}
}
</script>
<script async src="https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(key)}&loading=async&callback=init&language=sr-Latn&region=RS"></script>
</body></html>`;
}
