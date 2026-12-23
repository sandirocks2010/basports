import json,zipfile,collections
z=zipfile.ZipFile("ipl.zip")
teams=['Kolkata Knight Riders','Mumbai Indians','Chennai Super Kings','Royal Challengers Bengaluru','Rajasthan Royals','Sunrisers Hyderabad','Delhi Capitals','Punjab Kings','Lucknow Super Giants','Gujarat Titans']
data={}
for file in z.namelist():
 if file.endswith(".json"):
  j=json.loads(z.read(file))['info']
  for k,ns in j['players'].items():
   k={'Kings XI Punjab':teams[7],'Royal Challengers Bangalore':teams[3],'Delhi Daredevils':teams[6]}.get(k,k)
   for n in ns:
    p=data.setdefault(j['registry']['people'][n],{'name':n,'history':{}})
    p['history'].setdefault(k,set()).add(int(j['dates'][0][:4]))
if __name__=='__main__':
 for k in teams:
  print(k,', '.join(p['name'] for p in data.values() if 2022 in p['history'].get(k,set())))
 print(', '.join(p['name'] for p in data.values() if max(p['history'].get(teams[0],[2022]))<2022))
