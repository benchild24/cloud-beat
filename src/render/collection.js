// 图集索引固定，改动商店的供货顺序不会影响贴图位置。
export const columns=18, rows=11;
export const pictures=`
keycap mouse stylus usb webcam cpu5 cpu9 router gpu4060 gpu4090 gpu5090 projector
speaker subwoofer anc printer printer3d fan disc dish cable switch tower5g cd
floppy monitor4k curved cloudsrv datacenter quantum ddr4 hdd paste pad rj45 adapter
wrist glasses coffee duck plant memo ddr5 ssd aircool dock soundcard rgb
nic psu ink arm mic ups aio nas mobo ont chair calib
switches radiator cloudvip hifi hbm ln2 rack optics monitorsp pro8k dualpsu ruby
citrine sapphire emerald amethyst diamond obsidian moonstone amber pearl cateye tourmaline garnet
opal aquamarine sunstone energy medkit giftS giftL coupon reroll antivirus overclock patch
restore battery fortune chest goldchest skill-whale skill-claude skill-gpt skill-gemini hp-bank pig-bank loyalty
clover-medal medal key lock unlock refresh basket bag book compass wing lotus
shard seed paper rocket prism horn brush orbit optic note radar tea
aicluster macrokb stadium backbone supercomp printfarm cryostorm archive evolve pull wallet sync
heatgun screwdriver pentest overvolt fireopal spinel
qcrypto m_context m_flash m_guard m_link m_crack m_three m_pro star-dawn star-dusk
malware chiller cryogun roomba uav robodog leak dirtydata rootkit underclock condenser coldplate
charger firmware miner jailbreak allnight gacha glasscannon course docs mentor malachite
w_conch w_vault w_bone c_scroll c_amulet c_lens g_palette g_clapper g_tablet m_astro m_earring m_core
lipo cryolite xp
`.trim().split(/\s+/);
const frames=new Map(pictures.map((name,i)=>[name,i]));
export function pictureIndex(id){return frames.get(id)??-1;}

